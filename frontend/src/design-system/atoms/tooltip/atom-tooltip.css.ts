import { keyframes, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

const appear = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

// Inverted colours set the hint apart from the surface it floats over.
export const tooltip = style({
  maxWidth: vars.size.content.narrow,
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.onSurface,
  color: vars.color.surface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.bodySmall,
  selectors: {
    // The gap to the trigger, on the side the hint was placed.
    '&[data-placement="top"]': {
      translate: `0 calc(${vars.space.stack.tight} * -1)`,
    },
    '&[data-placement="bottom"]': {
      translate: `0 ${vars.space.stack.tight}`,
    },
    '&[data-placement="left"]': {
      translate: `calc(${vars.space.stack.tight} * -1) 0`,
    },
    '&[data-placement="right"]': {
      translate: `${vars.space.stack.tight} 0`,
    },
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
