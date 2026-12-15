import { z } from 'astro/zod';
import { widgetRegistry, type FieldDefinition } from './registry';
import { isLocalVideoPoster } from '../lib/youtube.mjs';

// Registry fields are dynamic by design: the concrete Zod type is determined by
// the field definition at runtime. Keep the generator itself loose while the
// generated discriminated union remains the strongly validating public schema.
function fieldSchema(field: FieldDefinition): any {
  let schema: any;

  switch (field.kind) {
    case 'string':
    case 'icon':
    case 'text':
    case 'image':
      schema = z.string();
      break;
    case 'number': {
      let numberSchema = z.number();
      if (field.min !== undefined) numberSchema = numberSchema.min(field.min);
      if (field.max !== undefined) numberSchema = numberSchema.max(field.max);
      schema = numberSchema;
      break;
    }
    case 'boolean':
      schema = z.boolean();
      break;
    case 'select': {
      const values = (field.options ?? []).map((option) => option.value);
      schema = values.length > 0 ? z.enum(values as [string, ...string[]]) : z.string();
      break;
    }
    case 'string-list':
      schema = z.array(z.string());
      break;
    case 'object':
      schema = z.object(Object.fromEntries((field.fields ?? []).map((child) => [child.name, fieldSchema(child)])));
      break;
    case 'object-list':
      schema = z.array(z.object(Object.fromEntries((field.fields ?? []).map((child) => [child.name, fieldSchema(child)]))));
      break;
  }

  if (field.validate) schema = schema.superRefine((value: unknown, ctx: z.RefinementCtx) => {
    const message = field.validate?.(value);
    if (message) ctx.addIssue({ code: 'custom', message });
  });
  if (field.defaultValue !== undefined) return schema.default(field.defaultValue as never);
  return field.required ? schema : schema.optional();
}

const blockSchemas = widgetRegistry.map((widget) => z.object({
  _template: z.literal(widget.name),
  ...Object.fromEntries(widget.fields.map((field) => [field.name, fieldSchema(field)])),
}));

export const pageBlockSchema = z.discriminatedUnion('_template', blockSchemas as any).superRefine((block: any, ctx) => {
  if (block._template !== 'video' || !block.youtube) return;
  if (block.poster && !isLocalVideoPoster(block.poster)) ctx.addIssue({ code: 'custom', path: ['poster'], message: 'YouTube requires a local raster image under /images/' });
  if (block.src || block.vimeo) ctx.addIssue({ code: 'custom', path: ['youtube'], message: 'Select one video source only' });
});
