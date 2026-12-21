import type { ReactElement } from "react";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { base, colors, sizes } from "./atom-icon.css.ts";
import type { IconColorRole } from "./roles/icon-color-role.ts";
import type { IconSizeRole } from "./roles/icon-size-role.ts";

/**
 * An icon from the design system's glyphs. With a label it is an image
 * that assistive technology announces; without one it is decoration next
 * to a text that already says what it means, and stays hidden.
 */
export function AtomIcon(props: {
  glyph: IconGlyph;
  size?: IconSizeRole;
  color?: IconColorRole;
  label?: string;
}): ReactElement {
  const labelled = props.label !== undefined;
  return (
    // The size role scales the drawing of the glyph.
    <svg
      className={`${base} ${sizes[props.size ?? "m"]} ${colors[props.color ?? "default"]}`}
      {...glyphSvgProps(props.glyph)}
      role={labelled ? "img" : undefined}
      aria-label={props.label}
      aria-hidden={labelled ? undefined : true}
    />
  );
}
