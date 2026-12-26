import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const card = style({
  display: "flex",
  flexDirection: "column",
  width: "100%",
  overflow: "hidden",
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.surfaceOverlay,
  boxShadow: vars.shadow.l,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
});

export const row = style({
  display: "flex",
  alignItems: "center",
});

// The whole card opens the details, so it is one large target.
export const open = style({
  position: "relative",
  flex: 1,
  minWidth: 0,
  minHeight: vars.size.interaction.touch,
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  border: "none",
  background: "none",
  color: "inherit",
  font: "inherit",
  textAlign: "start",
  cursor: "pointer",
  outline: "none",
  ":focus-visible": {
    boxShadow: `inset 0 0 0 ${vars.focus.width} ${vars.color.focusRing}`,
  },
});

const disc = style({
  display: "flex",
  flex: "none",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.compact,
  height: vars.size.interaction.compact,
  borderRadius: vars.radius.full,
});

// Each state has its own sign, not only its own colour.
export const signs = styleVariants({
  running: [
    disc,
    { backgroundColor: vars.color.selected, color: vars.color.onSelected },
  ],
  done: [
    disc,
    {
      backgroundColor: vars.color.successContainer,
      color: vars.color.onSuccessContainer,
    },
  ],
  failed: [
    disc,
    {
      backgroundColor: vars.color.dangerContainer,
      color: vars.color.onDangerContainer,
    },
  ],
});

export const glyph = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const words = style({
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
});

export const title = style({
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.body,
});

export const detail = style({
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
});

export const close = style({
  display: "flex",
  flex: "none",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.regular,
  height: vars.size.interaction.regular,
  marginInlineEnd: vars.space.element.compact,
  border: "none",
  borderRadius: vars.radius.m,
  background: "none",
  color: vars.color.onSurfaceMuted,
  cursor: "pointer",
  outline: "none",
  ":hover": { backgroundColor: vars.color.surfaceHover },
  ":focus-visible": {
    boxShadow: `0 0 0 ${vars.focus.width} ${vars.color.focusRing}`,
  },
});

// A native progress bar, so assistive technology reads the share done.
const bar = style({
  display: "block",
  width: "100%",
  height: vars.space.element.compact,
  appearance: "none",
  border: "none",
  backgroundColor: vars.color.surfaceMuted,
  selectors: {
    "&::-webkit-progress-bar": { backgroundColor: vars.color.surfaceMuted },
  },
});

const filled = (color: string) => ({
  color,
  selectors: {
    "&::-webkit-progress-value": { backgroundColor: color },
    "&::-moz-progress-bar": { backgroundColor: color },
  },
});

// The bar takes the colour of the state; the sign says it without colour.
export const bars = styleVariants({
  running: [bar, filled(vars.color.primary)],
  done: [bar, filled(vars.color.success)],
  failed: [bar, filled(vars.color.danger)],
});

// Read by assistive technology after the title and the detail, not shown.
export const hidden = style({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
