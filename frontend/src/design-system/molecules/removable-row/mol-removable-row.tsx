import type { ReactElement, ReactNode } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomTooltip } from "../../atoms/tooltip/atom-tooltip.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import {
  container,
  long,
  remove,
  row,
  short,
} from "./mol-removable-row.css.ts";

/**
 * One row of a list that is edited in place: a short field, a long field
 * that takes the rest, and a quiet button that removes the row, such as a
 * semester and what happened in it. Both fields have a label of one line;
 * the button stands level with the input of the short one. Its label names
 * what it removes, as every row has one. Where the row is narrow, such as
 * on a phone, the long field moves to a line of its own below; the focus
 * still goes through both fields first and then to the button.
 */
export function MolRemovableRow(props: {
  short: ReactNode;
  long: ReactNode;
  remove: { label: string; onPress: () => void };
}): ReactElement {
  return (
    <div className={container}>
      <div className={row}>
        <div className={short}>{props.short}</div>
        <div className={long}>{props.long}</div>
        <div className={remove}>
          <AtomTooltip text={props.remove.label}>
            <AtomButton
              label={props.remove.label}
              glyph={glyphs.close}
              appearance="quiet"
              onPress={props.remove.onPress}
            />
          </AtomTooltip>
        </div>
      </div>
    </div>
  );
}
