import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The aside sticks within its own layout, so the next layout's aside
// pushes it up as it arrives. Once both no longer fit side by side, the
// reversed wrap puts the aside on top of the content. The reversed wrap
// also turns flex-start into the bottom, which would park the aside at
// the end of its content where it cannot stick; start means the top.
export const layout = style({
  display: "flex",
  flexWrap: "wrap-reverse",
  alignItems: "start",
  gap: vars.space.stack.loose,
});

export const main = style({
  flex: `1 1 ${vars.size.content.narrow}`,
  minInlineSize: 0,
});

// Several cards in the aside stack and stick together.
export const aside = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  flex: `0 1 ${vars.size.content.sidebar}`,
  position: "sticky",
  insetBlockStart: vars.space.element.relaxed,
});
