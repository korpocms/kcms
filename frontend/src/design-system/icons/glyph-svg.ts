import { createElement, type ReactElement } from "react";
import type { IconGlyph } from "./icon-glyph.ts";

/**
 * The attributes and children of an `<svg>` that draws a glyph as
 * decoration, hidden from assistive technology. Atoms that cannot render
 * AtomIcon spread them on their own `<svg>`, which keeps its class name.
 * A heavier stroke keeps a glyph legible at small sizes.
 */
export function glyphSvgProps(
  glyph: IconGlyph,
  strokeWidth: "2" | "3" = "2",
): {
  readonly viewBox: string;
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: string;
  readonly strokeLinecap: "round";
  readonly strokeLinejoin: "round";
  readonly focusable: "false";
  readonly "aria-hidden": true;
  readonly children: readonly ReactElement[];
} {
  // The 24 × 24 grid and the round strokes belong to the drawings of the
  // glyphs.
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    focusable: "false",
    "aria-hidden": true,
    children: glyph.nodes.map(([element, attributes]) =>
      createElement(element, {
        key: JSON.stringify(attributes),
        ...attributes,
      }),
    ),
  };
}
