import React from 'react';
import { TextFieldPlugin, type TinaCMS } from 'tinacms';

const TextField = TextFieldPlugin.Component;

// TinaCMS 3.15.2 consumes the disabled flag in CSS without passing it
// to the native input. Keep the editor's normal field and validation, but
// block keyboard editing too when the collection requests a generated name.
export function lockGeneratedFilename(cms: TinaCMS): TinaCMS {
  cms.fields.add({
    ...TextFieldPlugin,
    __type: 'field',
    Component(props) {
      // The registry types cover all field kinds, but this wrapper replaces
      // only Tina's existing text plugin and forwards its original props.
      const textProps = props as Parameters<typeof TextField>[0];
      const input = <TextField {...textProps} />;
      if (textProps.field.name !== 'filename' || textProps.field.disabled !== true) return input;
      return (
        <fieldset disabled className="contents">
          {input}
        </fieldset>
      );
    },
  });
  return cms;
}
