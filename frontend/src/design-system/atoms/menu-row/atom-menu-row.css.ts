import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A row of a menu that opens a choice: name, value, chevron.
export const row = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  width: "100%",
  minHeight: vars.size.interaction.regular,
  paddingInline: vars.space.element.compact,
  border: "none",
  borderRadius: vars.radius.s,
  backgroundColor: "transparent",
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurface,
  textAlign: "start",
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered]": { backgroundColor: vars.color.surfaceHover },
    "&[data-disabled]": { color: vars.color.onDisabled, cursor: "default" },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: `calc(-1 * ${vars.focus.width})`,
    },
  },
});

export const name = style({
  flexShrink: 0,
});

// The value takes the room left and ends in an ellipsis when too long.
export const value = style({
  flex: 1,
  minWidth: 0,
  overflow: "hidden",
  textAlign: "end",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  color: vars.color.onSurfaceMuted,
});

export const changedValue = style([
  value,
  { color: vars.color.primary, fontWeight: vars.font.weight.label },
]);

export const chevron = style({
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  color: vars.color.onSurfaceMuted,
});
