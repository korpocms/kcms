import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Looks like a navigation link, so the entry sits among the others.
const navigationTrigger: StyleRule = {
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  width: "100%",
  minHeight: vars.size.interaction.regular,
  margin: 0,
  paddingInline: vars.space.element.regular,
  border: "none",
  borderRadius: vars.radius.m,
  background: "none",
  color: vars.color.onSurfaceMuted,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  textAlign: "start",
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}, color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-hovered], &[data-pressed]": {
      backgroundColor: vars.color.surfaceHover,
      color: vars.color.onSurface,
    },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
    // A finger needs a larger row than a mouse pointer.
    "(pointer: coarse)": { minHeight: vars.size.interaction.touch },
  },
};

// Reads as a heading; the chevron right after the label says it folds.
const sectionTrigger: StyleRule = {
  ...navigationTrigger,
  width: "auto",
  marginInlineStart: `calc(-1 * ${vars.space.element.regular})`,
  color: vars.color.onSurface,
  fontSize: vars.font.size.title,
  fontWeight: vars.font.weight.title,
  lineHeight: vars.font.lineHeight.title,
  letterSpacing: vars.font.letterSpacing.title,
};

// Reads as a line of the card it stands in, in the text's colour and size.
const detailTrigger: StyleRule = {
  ...navigationTrigger,
  width: "auto",
  marginInlineStart: `calc(-1 * ${vars.space.element.regular})`,
  color: vars.color.onSurface,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
};

export const triggers = styleVariants({
  navigation: navigationTrigger,
  section: sectionTrigger,
  detail: detailTrigger,
});

export const heading = style({ margin: 0 });

// The glyph before the label does not shrink in a narrow row.
export const leading = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  flexShrink: 0,
});

// Pushed to the end of the row; it turns over while the entries show.
const chevron: StyleRule = {
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  marginInlineStart: "auto",
  flexShrink: 0,
  transition: `rotate ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    '[aria-expanded="true"] > &': { rotate: "180deg" },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
};

export const chevrons = styleVariants({
  navigation: chevron,
  section: { ...chevron, marginInlineStart: 0 },
  detail: { ...chevron, marginInlineStart: 0 },
});

export const panels = styleVariants({
  // The entries below are indented, so they read as part of the area.
  navigation: {
    paddingBlockStart: vars.space.stack.tight,
    paddingInlineStart: vars.space.element.regular,
  },
  section: { paddingBlockStart: vars.space.stack.regular },
  detail: { paddingBlockStart: vars.space.stack.tight },
});

// After a glyph, the entries below start where the label does: their own
// padding matches the trigger's, so the indent is the glyph and its gap.
export const panelAfterGlyph = style({
  paddingBlockStart: vars.space.stack.tight,
  paddingInlineStart: `calc(${vars.size.icon.s} + ${vars.space.element.compact})`,
});
