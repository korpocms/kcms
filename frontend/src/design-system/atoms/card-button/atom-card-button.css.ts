import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Stretches the click target over the positioned card around it, like
// the card link, and rings the whole card on focus.
export const cardButton = style({
  padding: 0,
  border: "none",
  background: "none",
  color: vars.color.onSurface,
  font: "inherit",
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  textAlign: "start",
  cursor: "pointer",
  // The ring goes around the whole card, drawn by ::after.
  outline: "none",
  "::after": {
    content: '""',
    position: "absolute",
    inset: 0,
    borderRadius: "inherit",
  },
  selectors: {
    "&[data-focus-visible]::after": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
      borderRadius: vars.radius.m,
    },
  },
});
