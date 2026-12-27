import type { ReactElement } from "react";
import { Button } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  changedValue,
  chevron,
  name,
  row,
  value,
} from "./atom-menu-row.css.ts";

/**
 * A row of a menu. With value, it opens a choice in its place, such as a
 * filter in the filter menu: its name, its current value at the end, and
 * a chevron; isChanged colours the value, such as a filter that applies,
 * and Arrow Right presses it too. Without value it is an action, such as
 * the menu's reset, which isDisabled greys out while there is nothing to
 * do.
 */
export function AtomMenuRow(props: {
  name: string;
  value?: string;
  isChanged?: boolean;
  isDisabled?: boolean;
  onPress: () => void;
}): ReactElement {
  const opens = props.value !== undefined;
  return (
    <Button
      className={row}
      isDisabled={props.isDisabled ?? false}
      onPress={props.onPress}
      onKeyDown={(event) => {
        if (opens && event.key === "ArrowRight") {
          props.onPress();
          return;
        }
        // Other keys, such as Escape, still reach the menu around it.
        event.continuePropagation();
      }}
    >
      <span className={name}>{props.name}</span>
      {opens && (
        <>
          <span className={props.isChanged === true ? changedValue : value}>
            {props.value}
          </span>
          <svg className={chevron} {...glyphSvgProps(glyphs.chevronRight)} />
        </>
      )}
    </Button>
  );
}
