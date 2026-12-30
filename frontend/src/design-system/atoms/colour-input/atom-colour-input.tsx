import type { ReactElement } from "react";
import { field, labelText, well } from "./atom-colour-input.css.ts";

/**
 * A labelled well that opens the browser's colour picker, such as for the
 * colour a stripe is drawn in. value is a CSS colour of the form
 * "#rrggbb"; onChange receives the picked one in the same form. The
 * picker always holds a colour, so a colour that may be missing needs a
 * text field beside it.
 */
export function AtomColourInput(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}): ReactElement {
  return (
    <label className={field}>
      <span className={labelText}>{props.label}</span>
      <input
        className={well}
        type="color"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </label>
  );
}
