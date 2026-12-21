import type { ReactElement } from "react";
import { CheckboxField } from "react-aria-components";
import { AtomCheckbox } from "../../atoms/checkbox/atom-checkbox.tsx";
import { AtomFieldError } from "../../atoms/field-error/atom-field-error.tsx";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { field, messages } from "./mol-checkbox-field.css.ts";

/**
 * A single checkbox with its label beside it and an optional hint and error
 * below the label, such as a consent or a yes-or-no property of a record.
 * The field is invalid exactly while an error is set; the caller validates.
 * Hint and error describe the checkbox for assistive technology.
 */
export function MolCheckboxField(props: {
  label: string;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
  hint?: string;
  error?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
}): ReactElement {
  return (
    <CheckboxField
      className={field}
      isSelected={props.isSelected}
      onChange={props.onChange}
      isRequired={props.isRequired ?? false}
      isDisabled={props.isDisabled ?? false}
      isInvalid={props.error !== undefined}
      validationBehavior="aria"
    >
      <AtomCheckbox label={props.label} />
      <div className={messages}>
        <AtomFieldHint text={props.hint} />
        <AtomFieldError text={props.error} />
      </div>
    </CheckboxField>
  );
}
