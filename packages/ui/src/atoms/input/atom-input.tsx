import type { ReactElement } from "react";
import { Input } from "react-aria-components";
import { input } from "./atom-input.css.ts";

/**
 * The single-line text input of a field. It takes its value, type,
 * label, and validity from the field container it is placed in.
 */
export function AtomInput(): ReactElement {
  return <Input className={input} />;
}
