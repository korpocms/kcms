import type { ReactElement } from "react";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { badge, icon, strongTones, tones } from "./atom-badge.css.ts";
import type { BadgeToneRole } from "./roles/badge-tone-role.ts";

/** How strongly a badge shows its tone. */
export type BadgeEmphasis = "soft" | "strong";

/**
 * A short label that marks a status or category, such as in a table cell.
 * The tone only supports the label; the label itself says what it means.
 * An optional glyph before the label is decoration, such as a lock beside
 * "intern". Emphasis soft, the default, tints the badge; strong fills it
 * with the tone's colour, for a badge on a picture or one that must stand
 * out among soft ones.
 */
export function AtomBadge(props: {
  label: string;
  tone?: BadgeToneRole;
  emphasis?: BadgeEmphasis;
  glyph?: IconGlyph;
}): ReactElement {
  const tone = props.tone ?? "neutral";
  const look = props.emphasis === "strong" ? strongTones : tones;
  return (
    <span className={`${badge} ${look[tone]}`}>
      {props.glyph !== undefined && (
        <svg className={icon} {...glyphSvgProps(props.glyph)} />
      )}
      {props.label}
    </span>
  );
}
