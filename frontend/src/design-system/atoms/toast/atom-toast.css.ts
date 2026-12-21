import { keyframes, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

const enter = keyframes({
  from: { opacity: 0, translate: `0 ${vars.space.element.relaxed}` },
});

export const region = style({
  position: "fixed",
  insetBlockEnd: vars.space.element.spacious,
  insetInline: vars.space.element.relaxed,
  zIndex: 1,
  display: "flex",
  justifyContent: "flex-end",
  pointerEvents: "none",
});

export const toast = style({
  width: "100%",
  maxWidth: vars.size.content.narrow,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.surfaceOverlay,
  boxShadow: vars.shadow.l,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.body,
  pointerEvents: "auto",
  animation: `${enter} ${vars.motion.duration.long} ${vars.motion.easing.enter}`,
  "@media": {
    "(prefers-reduced-motion: reduce)": { animation: "none" },
  },
});
