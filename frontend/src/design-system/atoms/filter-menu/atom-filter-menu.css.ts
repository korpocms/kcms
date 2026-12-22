import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const dialog = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.stack.loose,
  padding: vars.space.element.regular,
  maxHeight: "inherit",
  overflowY: "auto",
  outline: "none",
});

export const group = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  alignSelf: "stretch",
});

export const header = style({
  color: vars.color.onSurfaceMuted,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
});

export const options = style({
  display: "flex",
  flexDirection: "column",
});

// The only button sits at the end of the row and shows while the row is
// hovered or holds the focus. Without hover, as on touch screens, it
// always shows.
export const option = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.element.compact,
  minHeight: vars.size.interaction.compact,
  paddingInline: vars.space.stack.tight,
  borderRadius: vars.radius.s,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
});

export const only = style({
  flexShrink: 0,
  minHeight: vars.size.interaction.compact,
  paddingInline: vars.space.element.compact,
  border: `${vars.border.width.regular} solid ${vars.color.primary}`,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surface,
  color: vars.color.primary,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  cursor: "pointer",
  outline: "none",
  opacity: 0,
  selectors: {
    [`${option}:hover &, ${option}:focus-within &`]: { opacity: 1 },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(hover: none)": { opacity: 1 },
  },
});

// A filter that hides entries is easy to forget; the trigger stays tinted.
export const active = style({
  color: vars.color.primary,
});
