import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  fontFamily: vars.font.family.text,
});

export const label = style({
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.onSurface,
});

// The whole card is the button, so the chosen value is one large target.
export const card = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  width: "100%",
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.selected,
  color: vars.color.onSurface,
  font: "inherit",
  textAlign: "start",
  cursor: "pointer",
  outline: "none",
  ":hover": { backgroundColor: vars.color.selectedHover },
  ":focus-visible": {
    boxShadow: `0 0 0 ${vars.focus.width} ${vars.color.focusRing}`,
  },
});

export const sign = style({
  display: "flex",
  flex: "none",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.regular,
  height: vars.size.interaction.regular,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  color: vars.color.primary,
});

export const glyph = style({
  width: vars.size.icon.m,
  height: vars.size.icon.m,
});

export const words = style({
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
});

export const title = style({
  fontSize: vars.font.size.body,
  lineHeight: vars.font.lineHeight.body,
});

export const detail = style({
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
});

// Says what a press does; the whole card responds.
export const action = style({
  flex: "none",
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.primary,
});
