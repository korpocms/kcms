import type { ReactElement } from "react";
import { TextArea } from "react-aria-components";
import { textArea } from "./atom-text-area.css.ts";

/**
 * The multi-line text input of a field, such as for a description. It
 * takes its value, label, and validity from the field container it is
 * placed in, and the user can make it taller.
 */
export function AtomTextArea(): ReactElement {
  return <TextArea className={textArea} rows={4} />;
}
