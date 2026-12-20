import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Allowed: tokens, 0, 1, percentages, and a mix of tokens.
export const badge = style({
  margin: 0,
  flexGrow: 1,
  width: "100%",
  color: vars.color.onPrimary,
  backgroundColor: `color-mix(in oklch, ${vars.color.primary} 80%, ${vars.color.onPrimary})`,
  padding: `calc(${vars.space.element.compact} / 2)`,
  fontWeight: vars.font.weight.label,
});

// Forbidden: literal colours, lengths, a gradient, and numbers.
export const literal = style({
  color: "#4c1d95",
  borderColor: "rgba(0, 0, 0, 0.5)",
  outlineColor: `color-mix(in srgb, ${vars.color.primary} 50%, white)`,
  padding: "4px",
  marginInline: `${vars.space.element.compact} 0.5rem`,
  backgroundImage: "linear-gradient(to right, red, blue)",
  fontWeight: 600,
  lineHeight: -2,
});
