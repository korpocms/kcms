import type { ReactElement } from "react";
import { key } from "./atom-key-hint.css.ts";

/**
 * A key or a key combination to press, set like a key cap, such as "↵"
 * or "Strg K" next to what it does. It is a hint for sighted keyboard
 * users; with isDecorative it is hidden from assistive technology, where
 * the control it belongs to names its shortcut itself.
 */
export function AtomKeyHint(props: {
  keys: string;
  isDecorative?: boolean;
}): ReactElement {
  return (
    <kbd
      className={key}
      aria-hidden={props.isDecorative === true ? true : undefined}
    >
      {props.keys}
    </kbd>
  );
}
