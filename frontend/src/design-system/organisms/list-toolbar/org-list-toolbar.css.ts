import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { stickyTop } from "../../tokens/sticky-top.css.ts";

// Sticks below what the frame keeps at the top, like part of the page's
// navigation; the background hides what scrolls beneath it, and the line
// below parts it from the list.
export const bar = style({
  position: "sticky",
  insetBlockStart: stickyTop,
  zIndex: 1,
  paddingBlock: vars.space.stack.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  backgroundColor: vars.color.background,
});
