import type { ReactElement } from "react";
import { Label } from "react-aria-components";
import { label } from "./atom-label.css.ts";

/**
 * The label of a field. Inside a field container it names the field's
 * input for assistive technology, and pressing it focuses the input.
 */
export function AtomLabel(props: { text: string }): ReactElement {
  return <Label className={label}>{props.text}</Label>;
}
