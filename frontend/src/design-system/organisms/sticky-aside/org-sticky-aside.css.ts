import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { stickyTop } from "../../tokens/sticky-top.css.ts";
import { sideBySideWidth } from "../../tokens/side-by-side.ts";

// The aside sticks within its own layout, so the next layout's aside
// pushes it up as it arrives. Once both no longer fit side by side, the
// reversed wrap puts the aside on top of the content. The reversed wrap
// also turns flex-start into the bottom, which would park the aside at
// the end of its content where it cannot stick; start means the top.
/**
 * Where the aside sticks: below what sticks above it, such as a sticky
 * page header, set by the page around it. Unset, near the top.
 */
export const stickyTopProperty = "--sticky-aside-top";

export const stack = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.section,
});

export const layout = style({
  containerType: "inline-size",
  display: "flex",
  flexWrap: "wrap-reverse",
  alignItems: "start",
  gap: vars.space.stack.loose,
});

// The content takes nearly all room beside the aside; once the aside
// wraps onto a line of its own, it grows to the full width.
export const main = style({
  flex: `999 1 ${vars.size.content.narrow}`,
  minInlineSize: 0,
});

// Several cards in the aside stack and stick together.
export const aside = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.section,
  flex: `1 1 ${vars.size.content.sidebar}`,
  position: "sticky",
  // Never above the padding of the box the page scrolls in, where it
  // would be cut, also where the sticking parts stop above the padding.
  insetBlockStart: `max(calc(${stickyTop} + var(${stickyTopProperty}, ${vars.space.element.relaxed})), ${vars.space.element.relaxed})`,
  // Above the content, such as on a phone, it scrolls away with the page;
  // sticking there, it would cover the content scrolling beneath it.
  "@container": {
    [`(width < ${sideBySideWidth})`]: { position: "static" },
  },
});
