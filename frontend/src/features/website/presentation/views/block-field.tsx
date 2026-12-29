import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { websiteMessages } from "../messages/website-messages";
import { numberOf, numberText } from "./number-input";

/** Why the value of a field cannot be saved. */
export type FieldError =
  | "none"
  | "required"
  | "too-long"
  | "out-of-range"
  | "refused";

/** What a control hands back; controls of several kinds may share one. */
export type EditorValue =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "number"; readonly number: number | null };

type TextControl<Kind extends string> = {
  readonly kind: Kind;
  readonly text: string;
  readonly maxLength: number | null;
};

type NumberControl = {
  readonly kind: "number";
  /** Null while the input is empty. */
  readonly number: number | null;
  readonly minimum: number | null;
  readonly maximum: number | null;
};

/**
 * A field of a block with its value and what is wrong with it. The kind
 * decides the control, so a new kind is a new member here and an arm in
 * BlockField.
 */
export type EditorField = {
  readonly name: string;
  readonly label: string;
  readonly isRequired: boolean;
  readonly error: FieldError;
  readonly control:
    | TextControl<"text">
    | TextControl<"richText">
    | NumberControl;
};

/**
 * The control of one field, chosen by the kind the API declares, never by
 * the block it belongs to (ADR 023).
 */
export function BlockField(props: {
  field: EditorField;
  onChange: (value: EditorValue) => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  const { label, isRequired, error, control } = props.field;
  switch (control.kind) {
    case "text":
      return (
        <MolTextField
          label={label}
          value={control.text}
          isRequired={isRequired}
          error={textError(error, control.maxLength, messages)}
          onChange={(text) => props.onChange({ kind: "text", text })}
        />
      );
    case "richText":
      return (
        <MolTextField
          label={label}
          value={control.text}
          isRequired={isRequired}
          isMultiline
          hint={messages.editor.richTextHint}
          error={textError(error, control.maxLength, messages)}
          onChange={(text) => props.onChange({ kind: "text", text })}
        />
      );
    case "number":
      return (
        <MolTextField
          label={label}
          value={numberText(control.number)}
          isRequired={isRequired}
          inputMode="numeric"
          error={numberError(error, control, messages)}
          onChange={(text) =>
            props.onChange({ kind: "number", number: numberOf(text) })
          }
        />
      );
  }
}

/** What is wrong with a number, or undefined. */
function numberError(
  error: FieldError,
  control: NumberControl,
  messages: (typeof websiteMessages)["de-DE"],
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "required":
    case "out-of-range":
      return messages.fieldErrors.outOfRange(control.minimum, control.maximum);
    case "too-long":
    case "refused":
      return messages.fieldErrors.refused;
  }
}

/** What is wrong with a text, or undefined. */
export function textError(
  error: FieldError,
  maxLength: number | null,
  messages: (typeof websiteMessages)["de-DE"],
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "required":
      return messages.fieldErrors.required;
    case "too-long":
      return messages.fieldErrors.tooLong(maxLength);
    case "out-of-range":
    case "refused":
      return messages.fieldErrors.refused;
  }
}
