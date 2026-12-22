import type { ReactElement, ReactNode } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { actions, fields, group, legend } from "./mol-field-group.css.ts";

/**
 * Fields that belong together under a title, such as one of several
 * people in a form; assistive technology reads the title with each field.
 * With removeAction, a labelled button in the title row removes the whole
 * group.
 */
export function MolFieldGroup(props: {
  title: string;
  fields: ReactNode;
  removeAction?: { label: string; onPress: () => void };
}): ReactElement {
  return (
    <fieldset className={group}>
      <legend className={legend}>
        <AtomText text={props.title} font="label" />
      </legend>
      <div className={actions}>
        {props.removeAction !== undefined && (
          <AtomButton
            label={props.removeAction.label}
            appearance="secondary"
            onPress={props.removeAction.onPress}
          />
        )}
      </div>
      <div className={fields}>{props.fields}</div>
    </fieldset>
  );
}
