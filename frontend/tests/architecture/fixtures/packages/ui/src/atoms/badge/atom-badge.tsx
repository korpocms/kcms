import type { ReactElement } from "react";
import { badge } from "./atom-badge.css.ts";

export function AtomBadge(props: { text: string }): ReactElement {
  return (
    // Allowed: a class from the style file.
    <span className={badge}>
      {/* Forbidden: an inline style. */}
      <span style={{ fontWeight: 700 }}>{props.text}</span>
    </span>
  );
}
