import { keyframes, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const trigger = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.regular,
  minHeight: vars.size.interaction.regular,
  paddingBlock: vars.space.stack.tight,
  paddingInlineStart: vars.space.element.regular,
  paddingInlineEnd: vars.space.element.compact,
  // A transparent border keeps the edge visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

// The colours of the trigger: primary for the one main choice of a page,
// secondary like a secondary button.
export const triggerRoles = styleVariants({
  primary: {
    backgroundColor: vars.color.primary,
    color: vars.color.onPrimary,
    selectors: {
      "&[data-hovered], &[data-pressed], &[aria-expanded='true']": {
        backgroundColor: vars.color.primaryHover,
      },
    },
  },
  secondary: {
    backgroundColor: vars.color.surface,
    borderColor: vars.color.outlineSubtle,
    color: vars.color.onSurface,
    selectors: {
      "&[data-hovered], &[data-pressed], &[aria-expanded='true']": {
        backgroundColor: vars.color.surfaceHover,
      },
    },
  },
});

export const icon = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const chevron = icon;

const appear = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

export const popover = style({
  width: vars.size.content.narrow,
  maxWidth: "100%",
  backgroundColor: vars.color.surfaceOverlay,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.m,
  outline: "none",
  selectors: {
    "&[data-entering]": {
      animation: `${appear} ${vars.motion.duration.short} ${vars.motion.easing.enter}`,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": {
      selectors: { "&[data-entering]": { animation: "none" } },
    },
  },
});

export const dialog = style({
  padding: vars.space.element.relaxed,
  maxHeight: "inherit",
  overflowY: "auto",
  outline: "none",
});

// The labels share one cell, so the cell is as wide as the widest.
export const labelSlot = style({
  display: "grid",
  justifyItems: "start",
});

export const labelStack = style({
  gridArea: "1 / 1",
});

export const labelReserve = style({
  gridArea: "1 / 1",
  visibility: "hidden",
});
