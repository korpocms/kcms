import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { stickyTop } from "../../tokens/sticky-top.css.ts";

// Nothing here clips its content, so parts of the feed can stick to the
// top of the screen while it scrolls.
export const page = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.screen.regular,
  maxWidth: vars.size.content.wide,
});

// Keeps the header in view; the background hides what scrolls beneath it.
export const stickyHeader = style({
  position: "sticky",
  insetBlockStart: stickyTop,
  zIndex: 1,
  paddingBlock: vars.space.stack.regular,
  backgroundColor: vars.color.background,
});
