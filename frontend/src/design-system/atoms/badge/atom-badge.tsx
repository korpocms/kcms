import type { ReactElement } from "react";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { badge, icon, tones } from "./atom-badge.css.ts";
import type { BadgeToneRole } from "./roles/badge-tone-role.ts";

/**
 * A short label that marks a status or category, such as in a table cell.
 * The tone only supports the label; the label itself says what it means.
 * An optional glyph before the label is decoration, such as a lock beside
 * "intern".
 */
export function AtomBadge(props: {
  label: string;
  tone?: BadgeToneRole;
  glyph?: IconGlyph;
}): ReactElement {
  return (
    <span className={`${badge} ${tones[props.tone ?? "neutral"]}`}>
      {props.glyph !== undefined && (
        <svg className={icon} {...glyphSvgProps(props.glyph)} />
      )}
      {props.label}
    </span>
  );
}
