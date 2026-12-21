import type { ReactElement } from "react";
import { badge, tones } from "./atom-badge.css.ts";
import type { BadgeToneRole } from "./roles/badge-tone-role.ts";

/**
 * A short label that marks a status or category, such as in a table cell.
 * The tone only supports the label; the label itself says what it means.
 */
export function AtomBadge(props: {
  label: string;
  tone?: BadgeToneRole;
}): ReactElement {
  return (
    <span className={`${badge} ${tones[props.tone ?? "neutral"]}`}>
      {props.label}
    </span>
  );
}
