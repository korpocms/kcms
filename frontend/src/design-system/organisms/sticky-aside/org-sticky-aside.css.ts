import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { stickyTop } from "../../tokens/sticky-top.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Container queries accept neither CSS variables nor calc() in
// vanilla-extract, so the width below which the aside no longer fits
// beside the content is computed here: the content's and the aside's
// widths and the gap between them, which share one unit.
const { content } = themeIndependentValues.size;
const widths = [
  content.narrow,
  content.sidebar,
  themeIndependentValues.space.stack.loose,
];
const unit = content.narrow.replace(/^[\d.]+/, "");
const sideBySide = `${widths.reduce((sum, width) => sum + Number.parseFloat(width), 0)}${unit}`;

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
  gap: vars.space.stack.loose,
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
  gap: vars.space.stack.loose,
  flex: `1 1 ${vars.size.content.sidebar}`,
  position: "sticky",
  insetBlockStart: `calc(${stickyTop} + var(${stickyTopProperty}, ${vars.space.element.relaxed}))`,
  // Above the content, such as on a phone, it scrolls away with the page;
  // sticking there, it would cover the content scrolling beneath it.
  "@container": {
    [`(width < ${sideBySide})`]: { position: "static" },
  },
});
