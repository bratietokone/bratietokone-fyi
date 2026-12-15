import { widgetRegistry, type FieldDefinition } from '../src/widgets/registry';
import { IconPickerField } from './fields/IconPickerField';

function toTinaField(field: FieldDefinition): any {
  const common = {
    name: field.name,
    label: field.label,
    description: field.description,
    required: field.required,
  };

  switch (field.kind) {
    case 'string':
      return { type: 'string', ...common, ...(field.validate ? { ui: { validate: field.validate } } : {}) };
    case 'icon':
      return { type: 'string', ...common, ui: { component: IconPickerField } };
    case 'text':
      return { type: 'string', ...common, ui: { component: 'textarea' } };
    case 'image':
      return { type: 'image', ...common };
    case 'number':
      return { type: 'number', ...common, ...(field.validate ? { ui: { validate: field.validate } } : {}) };
    case 'boolean':
      return { type: 'boolean', ...common };
    case 'select':
      return { type: 'string', ...common, options: field.options };
    case 'string-list':
      return { type: 'string', ...common, list: true };
    case 'object':
      return { type: 'object', ...common, fields: (field.fields ?? []).map(toTinaField) };
    case 'object-list':
      return {
        type: 'object',
        ...common,
        list: true,
        fields: (field.fields ?? []).map(toTinaField),
        ui: field.itemLabelField
          ? { itemProps: (item: any) => ({ label: item?.[field.itemLabelField!] || field.label }) }
          : undefined,
      };
  }
}

export const widgetTemplates = widgetRegistry.map((widget) => ({
  name: widget.name,
  label: `${widget.category} — ${widget.label}`,
  fields: widget.fields.map(toTinaField),
}));
