import type { ReactElement } from "react";
import { Button } from "react-aria-components";
import { chip } from "./atom-code-chip.css.ts";

/**
 * A small button that shows a piece of code, such as a keyword that a
 * press adds to a search query. The label is what it adds, set in the
 * monospace font.
 */
export function AtomCodeChip(props: {
  label: string;
  onPress: () => void;
}): ReactElement {
  return (
    <Button className={chip} onPress={props.onPress}>
      {props.label}
    </Button>
  );
}
