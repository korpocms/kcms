import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const page = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.screen.regular,
});

// The list keeps a fixed, comfortable width beside the details, which
// take the rest. Once the details would be narrower than a narrow column,
// they wrap below the list, and the list takes the full width; no
// breakpoint of its own is needed.
export const columns = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-start",
  gap: vars.space.screen.regular,
});

export const master = style({
  display: "flex",
  flexDirection: "column",
  flex: `1 1 calc(${vars.size.content.sidebar} * 4 / 3)`,
  gap: vars.space.stack.loose,
  minWidth: 0,
});

export const detail = style({
  display: "flex",
  flexDirection: "column",
  flex: `999 1 ${vars.size.content.narrow}`,
  gap: vars.space.stack.loose,
  minWidth: 0,
});

// Keeps the search of an endless list in reach; the background hides
// what scrolls beneath it.
export const masterToolbar = style({
  position: "sticky",
  insetBlockStart: 0,
  zIndex: 1,
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  paddingBlock: vars.space.stack.regular,
  backgroundColor: vars.color.background,
});

// Beside an endless list the details stay in view and scroll on their
// own when they are taller than the screen.
export const stickyDetail = style({
  position: "sticky",
  insetBlockStart: 0,
  maxBlockSize: vars.size.page.minHeight,
  overflowY: "auto",
});
