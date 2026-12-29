import { keyframes, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { touchFieldText } from "../../tokens/field-text.ts";

// Tinted like a selection, since it narrows down what is shown; the same
// as a removable chip, so a fixed filter and an editable one look alike.
export const tag = style({
  display: "inline-flex",
  alignItems: "center",
  maxWidth: "100%",
  minWidth: 0,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.selected,
  color: vars.color.onSelected,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
});

// Red and dashed like an error, and not tinted like a selection, so it
// never reads as a filter that applies.
export const unappliedTag = style([
  tag,
  {
    border: `${vars.border.width.regular} dashed ${vars.color.danger}`,
    backgroundColor: vars.color.dangerContainer,
    color: vars.color.onDangerContainer,
  },
]);

// Crossed out, so the tag says without colour that it does not apply.
export const unappliedName = style({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  fontFamily: vars.font.family.mono,
  textDecorationLine: "line-through",
});

export const statusGlyph = style({
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

const button = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: vars.size.icon.l,
  margin: 0,
  // A transparent border keeps the edge visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.full,
  backgroundColor: "transparent",
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered], &[data-pressed], &[aria-expanded='true']": {
      backgroundColor: vars.color.selectedHover,
    },
    // A part that does not apply stays red, so it never looks selected.
    [`${unappliedTag} &[data-hovered], ${unappliedTag} &[data-pressed], ${unappliedTag} &[aria-expanded='true']`]:
      { backgroundColor: vars.color.surfaceHover },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: `calc(${vars.focus.width} * -1)`,
    },
  },
} as const;

// The name reads lighter than the value, so the value stands out.
export const editButton = style({
  ...button,
  gap: vars.space.stack.tight,
  minWidth: 0,
  paddingInline: vars.space.stack.regular,
  paddingBlock: 0,
});

// The values being typed show the focus ring of a field.
export const editField = style([
  editButton,
  {
    cursor: "text",
    selectors: {
      "&:focus-within": {
        outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
        outlineOffset: `calc(${vars.focus.width} * -1)`,
      },
    },
  },
]);

export const name = style({
  flexShrink: 0,
  fontWeight: vars.font.weight.body,
});

export const value = style({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  fontWeight: vars.font.weight.label,
});

// As wide as its text, so the tag grows while values are typed.
export const valueInput = style({
  minWidth: vars.size.interaction.touch,
  fieldSizing: "content",
  margin: 0,
  padding: 0,
  border: "none",
  backgroundColor: "transparent",
  color: "inherit",
  font: "inherit",
  fontWeight: vars.font.weight.label,
  outline: "none",
  "@media": touchFieldText,
});

export const removeButton = style({
  ...button,
  flexShrink: 0,
  justifyContent: "center",
  width: vars.size.icon.l,
  padding: 0,
});

export const removeGlyph = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

const appear = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

export const popover = style({
  width: vars.size.content.sidebar,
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
