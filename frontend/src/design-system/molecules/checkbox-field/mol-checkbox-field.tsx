import type { ReactElement } from "react";
import { CheckboxGroup } from "react-aria-components";
import { AtomCheckbox } from "../../atoms/checkbox/atom-checkbox.tsx";
import { AtomFieldError } from "../../atoms/field-error/atom-field-error.tsx";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { field, messages } from "./mol-checkbox-field.css.ts";

// The single option of the group that connects hint and error to the
// checkbox.
const OPTION = "selected";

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
    <CheckboxGroup
      className={field}
      aria-label={props.label}
      value={props.isSelected ? [OPTION] : []}
      onChange={(value) => props.onChange(value.includes(OPTION))}
      isRequired={props.isRequired ?? false}
      isDisabled={props.isDisabled ?? false}
      isInvalid={props.error !== undefined}
      validationBehavior="aria"
    >
      <AtomCheckbox label={props.label} value={OPTION} />
      <div className={messages}>
        <AtomFieldHint text={props.hint} />
        <AtomFieldError text={props.error} />
      </div>
    </CheckboxGroup>
  );
}
