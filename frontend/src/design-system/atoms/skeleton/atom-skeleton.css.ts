import {
  keyframes,
  type StyleRule,
  style,
  styleVariants,
} from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { SkeletonShapeRole } from "./roles/skeleton-shape-role.ts";

// The pulse moves between two greys of the theme instead of fading, so it
// stays as calm in the dark theme as in the light one.
const pulse = keyframes({
  from: { backgroundColor: vars.color.surfaceHover },
  to: { backgroundColor: vars.color.surfaceMuted },
});

export const skeleton = style({
  position: "relative",
  display: "block",
  width: "100%",
  backgroundColor: vars.color.surfaceHover,
  animation: `${pulse} ${vars.motion.duration.loop} ${vars.motion.easing.standard} infinite alternate`,
  "@media": {
    "(prefers-reduced-motion: reduce)": { animation: "none" },
  },
});

const shapeStyles: Record<SkeletonShapeRole, StyleRule> = {
  // As high as body text, so a line placeholder takes the space of the
  // line it stands for.
  line: {
    height: vars.font.size.body,
    marginBlock: vars.space.stack.tight,
    borderRadius: vars.radius.s,
  },
  block: {
    height: "100%",
    minHeight: vars.size.interaction.regular,
    borderRadius: vars.radius.m,
  },
};

export const shapes = styleVariants(shapeStyles);

// Read by assistive technology, but takes no space and shows nothing.
export const hiddenLabel = style({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
