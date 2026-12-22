import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width at which the content stops wrapping is computed here.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;

// The sidebar and the content share a row while the content keeps at
// least half of the width; below that the content wraps under the
// sidebar, which then spans the width as a bar on top.
export const shell = style({
  display: "flex",
  flexWrap: "wrap",
  alignContent: "flex-start",
  backgroundColor: vars.color.surfaceRaised,
});

// Beside the content the sidebar is as high as the window, so the
// actions sit at its bottom; as a bar on top it is as high as its
// entries.
export const sidebar = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  flex: `1 1 ${vars.size.content.sidebar}`,
  maxBlockSize: vars.size.page.minHeight,
  overflowY: "auto",
  padding: vars.space.screen.compact,
  // Beside the content the sidebar stays in view, so the navigation is
  // reachable on pages that load endlessly upward. From twice the sidebar
  // width on, the content no longer wraps under it.
  "@media": {
    [`(min-width: ${twiceTheSidebar})`]: {
      position: "sticky",
      insetBlockStart: 0,
      alignSelf: "flex-start",
      blockSize: vars.size.page.minHeight,
    },
  },
});

export const brand = style({
  display: "flex",
  alignItems: "center",
});

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.stack.regular,
  marginBlockStart: "auto",
});

// The content draws the edge to the sidebar: on its start side beside
// it, on its top below it.
export const content = style({
  flex: "999 1 0%",
  minInlineSize: "50%",
  minBlockSize: vars.size.page.minHeight,
  paddingBlock: vars.space.screen.regular,
  paddingInline: vars.space.screen.regular,
  borderInlineStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  backgroundColor: vars.color.background,
});
