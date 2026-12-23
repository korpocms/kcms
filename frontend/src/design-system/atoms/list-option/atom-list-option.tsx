import type { ReactElement, ReactNode } from "react";
import {
  detail as detailText,
  end as endSlot,
  label as labelText,
  option,
  selected,
  struck,
  text,
} from "./atom-list-option.css.ts";

/**
 * An entry of a list that can be chosen, with an optional second line.
 * The chosen entry is marked as current for assistive technology. With
 * onMove, Alt with the up or down arrow moves the entry by one place, so
 * a list that can be reordered by dragging works by keyboard too. `end`
 * shows inside the entry, at the end of its first line, such as badges.
 * isStruck crosses the label out, such as for something called off.
 * The label may be marked up, such as with the parts that matched a
 * search emphasised; its text is the entry's name.
 */
export function AtomListOption(props: {
  label: ReactNode;
  detail?: string;
  end?: ReactNode;
  isSelected: boolean;
  isStruck?: boolean;
  onPress: () => void;
  onMove?: (direction: "up" | "down") => void;
}): ReactElement {
  const onMove = props.onMove;
  return (
    <button
      type="button"
      className={`${option} ${props.isSelected ? selected : ""}`}
      aria-current={props.isSelected ? "true" : undefined}
      aria-keyshortcuts={
        onMove === undefined ? undefined : "Alt+ArrowUp Alt+ArrowDown"
      }
      onClick={props.onPress}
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
