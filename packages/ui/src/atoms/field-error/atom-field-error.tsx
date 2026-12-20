import type { ReactElement } from "react";
import { FieldError } from "react-aria-components";
import { error } from "./atom-field-error.css.ts";

/**
 * The error message of a field. It shows only while its field container
 * is invalid, and then describes the field's input for assistive
 * technology. Without a text it renders nothing.
 */
export function AtomFieldError(props: {
  text: string | undefined;
}): ReactElement | null {
  if (props.text === undefined) {
    return null;
  }
  return <FieldError className={error}>{props.text}</FieldError>;
}
