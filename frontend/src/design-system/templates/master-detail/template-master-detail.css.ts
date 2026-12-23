import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { stickyTop } from "../../tokens/sticky-top.css.ts";

// On very wide screens the page keeps a readable width, centred in the
// content area, so list and details stay close together.
export const page = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.screen.regular,
  inlineSize: "100%",
  maxInlineSize: vars.size.content.wide,
  marginInline: "auto",
});

// The list keeps a fixed, comfortable width beside the details, which
// take the rest. Once the details would be narrower than a narrow column,
// they wrap below the list, and the list takes the full width; no
// breakpoint of its own is needed. Beside each other, a line between
// them runs at least most of the window down, so the eye finds where
// the details start even when both are short.
export const columns = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "stretch",
  rowGap: vars.space.screen.regular,
  selectors: {
    "&:not([data-wrapped])": {
      minBlockSize: `calc(${vars.size.page.minHeight} * 0.6)`,
    },
  },
});

export const master = style({
  display: "flex",
  flexDirection: "column",
  // Wide enough for the search and the filter in one row.
  flex: `1 1 calc(${vars.size.content.sidebar} * 7 / 4)`,
  gap: vars.space.stack.loose,
  minWidth: 0,
  selectors: {
    [`${columns}:not([data-wrapped]) > &`]: {
      paddingInlineEnd: vars.space.screen.regular,
      borderInlineEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
});

export const detail = style({
  display: "flex",
  flexDirection: "column",
  alignSelf: "flex-start",
  flex: `999 1 ${vars.size.content.narrow}`,
  gap: vars.space.stack.loose,
  minWidth: 0,
  selectors: {
    [`${columns}:not([data-wrapped]) > &`]: {
      paddingInlineStart: vars.space.screen.regular,
    },
  },
});

// Keeps the search of an endless list in reach; the background hides
// what scrolls beneath it.
export const masterToolbar = style({
  position: "sticky",
  insetBlockStart: stickyTop,
  zIndex: 1,
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-end",
  gap: vars.space.stack.regular,
  paddingBlock: vars.space.stack.regular,
  backgroundColor: vars.color.background,
});

// The search takes the row; the filter keeps its own width at the end,
// also on a phone, and wraps below the search only when even a short
// search would not fit beside it.
export const masterSearch = style({
  flex: `1 1 calc(${vars.size.content.sidebar} / 2)`,
  minWidth: 0,
});

// Beside an endless list the details stay in view and scroll on their
// own when they are taller than the screen.
export const stickyDetail = style({
  position: "sticky",
  insetBlockStart: stickyTop,
  maxBlockSize: `calc(${vars.size.page.minHeight} - ${stickyTop})`,
  overflowY: "auto",
});

// While the details show on their own on a narrow screen, the list keeps
// its place in the row, so the columns still wrap, but takes no height
// and cannot be seen or reached.
export const hiddenMaster = style({
  visibility: "hidden",
  blockSize: 0,
  overflow: "hidden",
});

export const backAction = style({
  display: "flex",
});

// Controls beside a search line up with its input, not with the label
// above it or a hint below it.
export const besideSearch = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.regular,
  alignSelf: "flex-start",
  // The label's line is its font size times its unitless line height.
  marginBlockStart: `calc(${vars.font.size.label} * ${vars.font.lineHeight.label} + ${vars.space.stack.regular})`,
});
