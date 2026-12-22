import {
  Cake,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  CircleExclamationPoint,
  Ellipsis,
  Info,
  ListFilter,
  Minus,
  Plus,
  Search,
} from "lucide";
import type { IconGlyph, IconNode } from "./icon-glyph.ts";

/**
 * The SVG elements AtomIcon can draw, as in IconNode.
 */
const ELEMENTS: ReadonlySet<string> = new Set([
  "path",
  "circle",
  "ellipse",
  "line",
  "polygon",
  "polyline",
  "rect",
]);

/**
 * The glyphs of the design system, named by what they show. The drawings
 * come from Lucide (lucide.dev, ISC licence); Lucide itself stays an
 * implementation detail of this file.
 */
export const glyphs: {
  readonly cake: IconGlyph;
  readonly calendar: IconGlyph;
  readonly check: IconGlyph;
  readonly alertCircle: IconGlyph;
  readonly plus: IconGlyph;
  readonly info: IconGlyph;
  readonly more: IconGlyph;
  readonly chevronLeft: IconGlyph;
  readonly chevronRight: IconGlyph;
  readonly chevronDown: IconGlyph;
  readonly chevronUp: IconGlyph;
  readonly chevronUpDown: IconGlyph;
  readonly minus: IconGlyph;
  readonly filter: IconGlyph;
  readonly search: IconGlyph;
} = {
  cake: glyph("cake", Cake),
  calendar: glyph("calendar", Calendar),
  check: glyph("check", Check),
  chevronUp: glyph("chevron-up", ChevronUp),
  chevronUpDown: glyph("chevron-up-down", ChevronsUpDown),
  minus: glyph("minus", Minus),
  filter: glyph("filter", ListFilter),
  alertCircle: glyph("alert-circle", CircleExclamationPoint),
  plus: glyph("plus", Plus),
  info: glyph("info", Info),
  more: glyph("more", Ellipsis),
  chevronLeft: glyph("chevron-left", ChevronLeft),
  chevronRight: glyph("chevron-right", ChevronRight),
  chevronDown: glyph("chevron-down", ChevronDown),
  search: glyph("search", Search),
};

/**
 * Converts a Lucide drawing into a glyph: every element must be one AtomIcon
 * can draw, and every attribute becomes a string.
 */
function glyph(
  name: string,
  lucideNodes: readonly (readonly [
    string,
    Readonly<Record<string, string | number | undefined>>,
  ])[],
): IconGlyph {
  const nodes = lucideNodes.map(([element, attributes]): IconNode => {
    if (!isIconElement(element)) {
      throw new Error(`Glyph "${name}" uses the unsupported <${element}>.`);
    }
    const strings: Record<string, string> = {};
    for (const [key, value] of Object.entries(attributes)) {
      if (value !== undefined) {
        strings[key] = String(value);
      }
    }
    return [element, strings];
  });
  return { name, nodes, __brand: "IconGlyph" };
}

function isIconElement(element: string): element is IconNode[0] {
  return ELEMENTS.has(element);
}
