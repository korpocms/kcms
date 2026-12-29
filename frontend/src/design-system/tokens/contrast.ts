import { type BrandName, brandRamps } from "../primitives/brand.ts";
import { brandVariables } from "../primitives/brand-variables.ts";
import type { ThemeValues } from "./theme-values.ts";

/**
 * The name of a colour token.
 */
export type ColorToken = keyof ThemeValues["color"];

/**
 * A foreground colour drawn on a background colour, with the contrast
 * ratio WCAG 2.2 AA requires for it: 4.5 for text (1.4.3), 3 for outlines,
 * focus indicators, and other non-text items (1.4.11).
 */
export type ContrastPair = {
  readonly foreground: ColorToken;
  readonly background: ColorToken;
  readonly minimum: 4.5 | 3;
};

const surfaces = [
  "ground",
  "background",
  "surface",
  "surfaceRaised",
  "surfaceOverlay",
  "surfaceMuted",
  "surfaceHover",
] as const;

/**
 * Every pair of colour tokens that is drawn on top of each other. Every
 * theme must meet the minimum of each pair with every brand; the
 * architecture rule TokenPairsMeetContrast (ARCH-27) checks it. Add a pair here whenever a
 * component draws a colour on a background that is not listed yet.
 * outlineSubtle and scrim are deliberately not listed: they only decorate,
 * and every control they surround has an edge, text, or icon of its own.
 * A swatch is the primary colour of its brand, which is listed.
 * overlay is translucent, so no ratio of its own exists: onScrim on it
 * over a white photo, its brightest ground, is about 7:1.
 */
export const contrastPairs: readonly ContrastPair[] = [
  ...surfaces.flatMap((background) => [
    pair("onSurface", background, 4.5),
    pair("onSurfaceMuted", background, 4.5),
    pair("primary", background, 4.5),
    pair("danger", background, 4.5),
    pair("success", background, 3),
    pair("warning", background, 3),
    pair("outline", background, 3),
    pair("focusRing", background, 3),
  ]),
  pair("onPrimary", "primary", 4.5),
  pair("onDanger", "danger", 4.5),
  // Strong badges: text on the tone's own colour.
  pair("onSuccess", "success", 4.5),
  pair("onWarning", "warning", 4.5),
  // The selected item, such as the current page of a navigation, and the
  // primary badge.
  pair("onSelected", "selected", 4.5),
  // A selected row or card, such as the record open in the record panel,
  // keeps its own text, links, and field edges.
  pair("onSurface", "selected", 4.5),
  pair("onSurfaceMuted", "selected", 4.5),
  pair("primary", "selected", 4.5),
  pair("outline", "selected", 3),
  pair("onSurface", "selectedHover", 4.5),
  pair("onSurfaceMuted", "selectedHover", 4.5),
  pair("primary", "selectedHover", 4.5),
  pair("focusRing", "selected", 3),
  // Notices and badges on a tinted background, with an icon in the tone.
  pair("onDangerContainer", "dangerContainer", 4.5),
  pair("onSurface", "dangerContainer", 4.5),
  pair("danger", "dangerContainer", 3),
  pair("onSuccessContainer", "successContainer", 4.5),
  pair("success", "successContainer", 3),
  pair("onWarningContainer", "warningContainer", 4.5),
  pair("warning", "warningContainer", 3),
  // Controls while they are hovered or pressed.
  pair("onPrimary", "primaryHover", 4.5),
  pair("onDanger", "dangerHover", 4.5),
  pair("onSelected", "selectedHover", 4.5),
  // Tooltips, in inverted colours.
  pair("surface", "onSurface", 4.5),
  // QR codes, whose scanners need the contrast.
  pair("qrModule", "qrBackground", 4.5),
  // onDisabled on disabled is deliberately not listed: WCAG 1.4.3 and
  // 1.4.11 exempt inactive user interface components from the minimum.
];

/**
 * The brands whose ramps every theme is checked with.
 */
export const contrastBrands = Object.keys(brandRamps) as BrandName[];

const variablesByBrand = new Map(
  contrastBrands.map((name) => [name, brandVariables(name)]),
);

/**
 * The colour a token has when the document chooses a brand: a reference
 * to one of its variables becomes the value of that variable, and any
 * other colour stays as it is.
 */
export function resolveColor(color: string, brandName: BrandName): string {
  const variable = /^var\((--kcms-[a-z]+-\d+),/.exec(color)?.[1];
  if (variable === undefined) {
    return color;
  }
  const resolved = variablesByBrand.get(brandName)?.[variable];
  if (resolved === undefined) {
    throw new Error(`The brand "${brandName}" does not set ${variable}.`);
  }
  return resolved;
}

/**
 * The contrast ratio of two colours in the form #RRGGBB, from 1 to 21, as
 * defined by WCAG 2.x.
 */
export function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function pair(
  foreground: ColorToken,
  background: ColorToken,
  minimum: 4.5 | 3,
): ContrastPair {
  return { foreground, background, minimum };
}

/**
 * The relative luminance of a colour in the form #RRGGBB.
 */
function luminance(color: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (match === null) {
    throw new Error(`Colour "${color}" is not in the form #RRGGBB.`);
  }
  const [red, green, blue] = match
    .slice(1)
    .map((hex) => channel(Number.parseInt(hex, 16) / 255));
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

function channel(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
