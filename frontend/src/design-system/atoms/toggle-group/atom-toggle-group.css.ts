import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const group = style({
  display: "inline-flex",
  padding: vars.border.width.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
});

export const option = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: vars.size.interaction.regular,
  minHeight: vars.size.interaction.regular,
  // A transparent border keeps the chosen option visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
  backgroundColor: "transparent",
  color: vars.color.onSurfaceMuted,
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered]": {
      backgroundColor: vars.color.surfaceHover,
    },
    "&[data-selected]": {
      backgroundColor: vars.color.selected,
      borderColor: vars.color.outlineSubtle,
      color: vars.color.onSelected,
    },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

export const icon = style({
  display: "block",
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});
