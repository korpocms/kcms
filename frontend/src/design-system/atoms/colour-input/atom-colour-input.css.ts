import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.stack.regular,
});

export const labelText = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.onSurface,
});

// A square as high as an input; the browser draws the colour inside it.
export const well = style({
  width: vars.size.interaction.regular,
  height: vars.size.interaction.regular,
  margin: 0,
  padding: vars.space.stack.tight,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  cursor: "pointer",
  selectors: {
    "&:hover": { borderColor: vars.color.onSurfaceMuted },
    "&:focus-visible": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});
