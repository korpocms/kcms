import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { TextColorRole } from "./roles/text-color-role.ts";
import type { TextFontRole } from "./roles/text-font-role.ts";

export const base = style({
  margin: 0,
  fontFamily: vars.font.family.text,
});

function font(role: keyof typeof vars.font.size): StyleRule {
  return {
    fontSize: vars.font.size[role],
    fontWeight: vars.font.weight[role],
    lineHeight: vars.font.lineHeight[role],
    letterSpacing: vars.font.letterSpacing[role],
  };
}

const fontStyles: Record<TextFontRole, StyleRule> = {
  display: font("display"),
  heading: font("heading"),
  title: font("title"),
  body: font("body"),
  "body-small": font("bodySmall"),
  label: font("label"),
  // Eyebrows are set in capitals, so they read as a label above a title.
  eyebrow: { ...font("eyebrow"), textTransform: "uppercase" },
  // Monospace fonts look larger than the text font at the same size, so
  // code takes the small body size to sit level with body text.
  code: { ...font("bodySmall"), fontFamily: vars.font.family.mono },
};

export const fonts = styleVariants(fontStyles);

const colorStyles: Record<TextColorRole, StyleRule> = {
  default: { color: vars.color.onSurface },
  muted: { color: vars.color.onSurfaceMuted },
  faint: { color: vars.color.onSurfaceMuted },
  primary: { color: vars.color.primary },
  danger: { color: vars.color.danger },
  inherit: { color: "inherit" },
};

export const colors = styleVariants(colorStyles);

export const struck = style({ textDecorationLine: "line-through" });

// A truncated text stays on one line and ends in an ellipsis where it does
// not fit. As a block it takes the width it is given, and the minimum size
// of zero lets it shrink as an item of a flex row.
export const truncated = style({
  display: "block",
  minInlineSize: 0,
  maxInlineSize: "100%",
  overflow: "hidden",
  whiteSpace: "nowrap",
  textOverflow: "ellipsis",
});

// Line breaks of the text start new lines; spaces still collapse and long
// lines still wrap.
export const lineBreaks = style({ whiteSpace: "pre-line" });
