import type { ReactElement, ReactNode } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomTooltip } from "../../atoms/tooltip/atom-tooltip.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { remove, row } from "./mol-removable-row.css.ts";

/**
 * One row of a list that is edited in place: a short field, a long field
 * that takes the rest, and a quiet button that removes the row, such as a
 * semester and what happened in it. Both fields have a label of one line;
 * the button stands level with their inputs. Its label names what it
 * removes, as every row has one.
 */
export function MolRemovableRow(props: {
  short: ReactNode;
  long: ReactNode;
  remove: { label: string; onPress: () => void };
}): ReactElement {
  return (
    <div className={row}>
      {props.short}
      {props.long}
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
  );
}
