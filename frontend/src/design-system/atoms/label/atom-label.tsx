import type { ReactElement } from "react";
import { Label } from "react-aria-components";
import { hidden, label } from "./atom-label.css.ts";

/**
 * The label of a field. Inside a field container it names the field's
 * input for assistive technology, and pressing it focuses the input.
 * isHidden keeps it for assistive technology only, where the field shows
 * its purpose otherwise, such as a search with an icon and a placeholder.
 */
export function AtomLabel(props: {
  text: string;
  isHidden?: boolean;
}): ReactElement {
  return (
    <Label className={props.isHidden === true ? hidden : label}>
      {props.text}
    </Label>
  );
}
