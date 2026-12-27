import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Tinted like a selection, since it narrows down what is shown.
export const chip = style({
  display: "inline-flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
  maxWidth: "100%",
  minWidth: 0,
  paddingInlineStart: vars.space.stack.regular,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.selected,
  color: vars.color.onSelected,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.bodySmall,
});

export const text = style({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

export const removeButton = style({
  display: "inline-flex",
  flexShrink: 0,
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.icon.l,
  height: vars.size.icon.l,
  margin: 0,
  padding: 0,
  // A transparent border keeps the edge visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.full,
  backgroundColor: "transparent",
  color: "inherit",
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered], &[data-pressed]": {
      backgroundColor: vars.color.selectedHover,
    },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: `calc(${vars.focus.width} * -1)`,
    },
  },
});

export const removeGlyph = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});
