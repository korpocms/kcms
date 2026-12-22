import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Without a width of its own the frame never widens its container, such
// as the detail row of a table; it fills the container and scrolls
// sideways when a line is longer.
export const frame = style({
  boxSizing: "border-box",
  width: 0,
  minWidth: "100%",
  margin: 0,
  overflowX: "auto",
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surfaceMuted,
  selectors: {
    "&:focus-visible": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

// The padding sits on the code, not on the frame, so it scrolls along and
// the end of the longest line keeps its distance to the edge.
export const code = style({
  width: "max-content",
  minWidth: "100%",
  boxSizing: "border-box",
  margin: 0,
  paddingBlock: vars.space.element.compact,
  paddingInline: vars.space.element.regular,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.mono,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  whiteSpace: "pre",
});
