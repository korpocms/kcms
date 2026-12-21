import type { ReactElement } from "react";
import {
  detail as detailText,
  label as labelText,
  option,
  selected,
} from "./atom-list-option.css.ts";

/**
 * An entry of a list that can be chosen, with an optional second line.
 * The chosen entry is marked as current for assistive technology. With
 * onMove, Alt with the up or down arrow moves the entry by one place, so
 * a list that can be reordered by dragging works by keyboard too.
 */
export function AtomListOption(props: {
  label: string;
  detail?: string;
  isSelected: boolean;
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
      <span className={labelText}>{props.label}</span>
      {props.detail !== undefined && (
        <span className={detailText}>{props.detail}</span>
      )}
    </button>
  );
}
