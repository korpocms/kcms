import type { ReactElement, ReactNode } from "react";
import type { PlotColorRole } from "../plot/roles/plot-color-role.ts";
import {
  detail as detailText,
  end as endSlot,
  label as labelText,
  option,
  selected,
  start as startSlot,
  struck,
  text,
  tints,
} from "./atom-list-option.css.ts";

/**
 * An entry of a list that can be chosen, with an optional second line.
 * The chosen entry is marked as current for assistive technology. With
 * onMove, Alt with the up or down arrow moves the entry by one place, so
 * a list that can be reordered by dragging works by keyboard too. `end`
 * shows inside the entry, at the end of its first line, such as badges.
 * isStruck crosses the label out, such as for something called off.
 * The label may be marked up, such as with the parts that matched a
 * search emphasised; its text is the entry's name. `start` shows before
 * the label, centred on its first line, such as the swatch of a series.
 * With tint, the entry stands for something with that colour, such as a
 * series of a chart: while the pointer rests on it or it has the
 * keyboard focus, it shows a dimmed version of the colour. onHoverChange
 * gets true when the pointer enters the entry or it gets the focus, and
 * false when it leaves or loses it.
 */
export function AtomListOption(props: {
  label: ReactNode;
  detail?: string;
  start?: ReactNode;
  end?: ReactNode;
  isSelected: boolean;
  isStruck?: boolean;
  tint?: PlotColorRole;
  onPress: () => void;
  onMove?: (direction: "up" | "down") => void;
  onHoverChange?: (isHovered: boolean) => void;
}): ReactElement {
  const onMove = props.onMove;
  const onHoverChange = props.onHoverChange;
  return (
    <button
      type="button"
      className={[
        option,
        props.isSelected ? selected : "",
        props.tint === undefined ? "" : tints[props.tint],
      ].join(" ")}
      aria-current={props.isSelected ? "true" : undefined}
      aria-keyshortcuts={
        onMove === undefined ? undefined : "Alt+ArrowUp Alt+ArrowDown"
      }
      onClick={props.onPress}
      onPointerEnter={() => onHoverChange?.(true)}
      onPointerLeave={() => onHoverChange?.(false)}
      onFocus={() => onHoverChange?.(true)}
      onBlur={() => onHoverChange?.(false)}
      onKeyDown={(event) => {
        if (onMove === undefined || !event.altKey) {
          return;
        }
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          onMove(event.key === "ArrowUp" ? "up" : "down");
        }
      }}
    >
      {props.start !== undefined && (
        <span className={startSlot}>{props.start}</span>
      )}
      <span className={text}>
        <span
          className={`${labelText} ${props.isStruck === true ? struck : ""}`}
        >
          {props.label}
        </span>
        {props.detail !== undefined && (
          <span className={detailText}>{props.detail}</span>
        )}
      </span>
      {props.end !== undefined && <span className={endSlot}>{props.end}</span>}
    </button>
  );
}
