import type { ReactElement } from "react";
import { CheckboxField, CheckboxGroup } from "react-aria-components";
import { AtomCheckbox } from "../../atoms/checkbox/atom-checkbox.tsx";
import { AtomFieldError } from "../../atoms/field-error/atom-field-error.tsx";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { detail, field, option, options } from "./mol-checkbox-group.css.ts";

/**
 * A labelled choice of any number of a few options, listed one below the
 * other, with an optional hint and error. value holds the values of the
 * selected options. The group is invalid exactly while an error is set;
 * the caller validates. Hint and error describe the group and each option
 * for assistive technology. An option's detail, such as how many
 * records it stands for, stands muted at the end of its line.
 */
export function MolCheckboxGroup(props: {
  label: string;
  options: readonly {
    value: string;
    label: string;
    detail?: string;
    isDisabled?: boolean;
  }[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  hint?: string;
  error?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
}): ReactElement {
  return (
    <CheckboxGroup
      className={field}
      value={[...props.value]}
      onChange={props.onChange}
      isRequired={props.isRequired ?? false}
      isDisabled={props.isDisabled ?? false}
      isInvalid={props.error !== undefined}
      validationBehavior="aria"
    >
      <AtomLabel text={props.label} />
      <div className={options}>
        {props.options.map((entry) => (
          <CheckboxField
            key={entry.value}
            className={entry.detail === undefined ? undefined : option}
            value={entry.value}
            isDisabled={entry.isDisabled ?? false}
          >
            <AtomCheckbox label={entry.label} />
            {entry.detail !== undefined && (
              <div className={detail}>
                <AtomText text={entry.detail} font="body-small" color="muted" />
              </div>
            )}
          </CheckboxField>
        ))}
      </div>
      <AtomFieldHint text={props.hint} />
      <AtomFieldError text={props.error} />
    </CheckboxGroup>
  );
}
