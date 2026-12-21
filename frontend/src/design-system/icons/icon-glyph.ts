/**
 * An SVG element a glyph is drawn with.
 */
type IconElement =
  | "path"
  | "circle"
  | "ellipse"
  | "line"
  | "polygon"
  | "polyline"
  | "rect";

/**
 * One element of a glyph: its SVG element and the attributes that place
 * it, such as `d` for a path, on a 24 × 24 grid drawn with round strokes.
 */
export type IconNode = readonly [
  element: IconElement,
  attributes: Readonly<Record<string, string>>,
];

/**
 * The drawing of an icon, as data. Only the glyphs in glyphs.ts exist;
 * the brand keeps callers from making their own, so every icon comes from
 * the design system's set. AtomIcon draws it.
 */
export type IconGlyph = {
  readonly name: string;
  readonly nodes: readonly IconNode[];
} & { readonly __brand: "IconGlyph" };
