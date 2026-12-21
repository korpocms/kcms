import type { ReactElement } from "react";
import { badge } from "./atom-badge.css.ts";

/**
 * A small count on an entry, such as the open items of an area. It
 * is decoration: the entry it belongs to names the count for assistive
 * technology.
 */
export function AtomBadge(props: { count: number }): ReactElement {
  return (
    <span className={badge} aria-hidden="true">
      {props.count}
    </span>
  );
}
