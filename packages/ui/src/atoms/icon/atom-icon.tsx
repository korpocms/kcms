import { createElement, type ReactElement } from "react";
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
    // The 24 × 24 grid and the round strokes of width 2 belong to the
    // drawings of the glyphs; the size role scales them.
    <svg
      className={`${base} ${sizes[props.size ?? "m"]} ${colors[props.color ?? "default"]}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      role={labelled ? "img" : undefined}
      aria-label={props.label}
      aria-hidden={labelled ? undefined : true}
    >
      {props.glyph.nodes.map(([element, attributes]) =>
        createElement(element, {
          key: JSON.stringify(attributes),
          ...attributes,
        }),
      )}
    </svg>
  );
}
