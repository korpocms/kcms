import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const checkbox = style({
  // Holds the hidden input, which otherwise makes the document scroll.
  position: "relative",
  display: "inline-flex",
  alignItems: "flex-start",
  gap: vars.space.element.compact,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurface,
  cursor: "pointer",
  selectors: {
    "&[data-disabled]": {
      color: vars.color.onDisabled,
      cursor: "not-allowed",
    },
  },
});

// As tall as one line of the label, so the box stays centred on the first
// line when the label wraps.
export const line = style({
  display: "flex",
  alignItems: "center",
  height: "1lh",
  flexShrink: 0,
});

export const box = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  boxSizing: "border-box",
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.s,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surface,
  color: vars.color.onPrimary,
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}, border-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    [`${checkbox}[data-hovered] &`]: {
      borderColor: vars.color.onSurfaceMuted,
    },
    [`${checkbox}[data-selected] &, ${checkbox}[data-indeterminate] &`]: {
      borderColor: vars.color.primary,
      backgroundColor: vars.color.primary,
    },
    [`${checkbox}[data-invalid] &`]: {
      borderColor: vars.color.danger,
    },
    [`${checkbox}[data-invalid][data-selected] &, ${checkbox}[data-invalid][data-indeterminate] &`]:
      {
        backgroundColor: vars.color.danger,
        color: vars.color.onDanger,
      },
    [`${checkbox}[data-focus-visible] &`]: {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    [`${checkbox}[data-disabled] &`]: {
      borderColor: vars.color.onDisabled,
      backgroundColor: vars.color.disabled,
      color: vars.color.onDisabled,
      boxShadow: "none",
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const mark = style({
  display: "block",
  width: "100%",
  height: "100%",
});

// Read by assistive technology only; the checkbox stands on what it selects.
export const hiddenLabel = style({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});

// Without its label the box alone is small to hit; the area around it
// answers too, large enough for a finger on a touch screen.
export const touchArea = style({
  justifyContent: "center",
  alignItems: "center",
  minInlineSize: vars.size.interaction.compact,
  minBlockSize: vars.size.interaction.compact,
  "@media": {
    "(pointer: coarse)": {
      minInlineSize: vars.size.interaction.touch,
      minBlockSize: vars.size.interaction.touch,
    },
  },
});
