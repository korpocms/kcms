import type { ReactElement } from "react";
import { badge, tones } from "./atom-count.css.ts";
import type { CountToneRole } from "./roles/count-tone-role.ts";

/**
 * A small count on an entry, such as the open items of an area. It
 * is decoration: the entry it belongs to names the count for assistive
 * technology.
 */
export function AtomCount(props: {
  count: number;
  tone?: CountToneRole;
}): ReactElement {
  return (
    <span
      className={`${badge} ${tones[props.tone ?? "neutral"]}`}
      aria-hidden="true"
    >
      {props.count}
    </span>
  );
}
