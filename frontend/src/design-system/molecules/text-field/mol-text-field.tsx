import type { ReactElement } from "react";
import { TextField } from "react-aria-components";
import { AtomFieldError } from "../../atoms/field-error/atom-field-error.tsx";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { AtomInput } from "../../atoms/input/atom-input.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomTextArea } from "../../atoms/text-area/atom-text-area.tsx";
import { field } from "./mol-text-field.css.ts";

/**
 * A labelled single-line text field with an optional hint and error. The
 * field is invalid exactly while an error is set; the caller validates,
 * so the browser's own validation messages never appear. Hint and error
 * describe the input for assistive technology. autoComplete tells the
 * browser and password managers what the field holds, so they can fill it.
 * With suggestions, the browser offers them while the user types; any
 * other text stays allowed. With isMultiline, the field takes several
 * lines, such as a description, and offers no suggestions. The numeric
 * inputMode makes touch keyboards show digits; the caller drops others.
 */
export function MolTextField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  isRequired?: boolean;
  type?: "text" | "email" | "password" | "date" | "tel";
  autoComplete?:
    | "off"
    | "name"
    | "given-name"
    | "family-name"
    | "bday"
    | "email"
    | "tel"
    | "username"
    | "current-password"
    | "new-password";
  suggestions?: readonly string[];
  isMultiline?: boolean;
  inputMode?: "numeric";
}): ReactElement {
  return (
    <TextField
      className={field}
      value={props.value}
      onChange={props.onChange}
      type={props.type ?? "text"}
      inputMode={props.inputMode}
      autoComplete={props.autoComplete}
      isRequired={props.isRequired ?? false}
      isInvalid={props.error !== undefined}
      validationBehavior="aria"
    >
      <AtomLabel text={props.label} />
      {props.isMultiline === true ? (
        <AtomTextArea />
      ) : (
        <AtomInput suggestions={props.suggestions} />
      )}
      <AtomFieldHint text={props.hint} />
      <AtomFieldError text={props.error} />
    </TextField>
  );
}
