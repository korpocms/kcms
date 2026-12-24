import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { noPageTop, pageTopVar } from "../../tokens/sticky-top.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width from which the content sits beside the sidebar is computed
// here: there the content keeps at least the width of the sidebar.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;
/**
 * The media query of the windows wide enough for the sidebar beside the
 * content; the template places its search slot by it.
 */
export const besideTheSidebar = `(min-width: ${twiceTheSidebar})`;

// On a phone the top bar stands above the content, and together they fill
// the window. From twice the sidebar width on, the sidebar and the content
// share a row.
// On a phone what sticks in the content stops below the top bar: the menu
// button, the paddings around it, and the edge below.
export const shell = style({
  display: "flex",
  flexDirection: "column",
  minBlockSize: vars.size.page.minHeight,
  backgroundColor: vars.color.surfaceRaised,
  vars: {
    [pageTopVar]: `calc(${vars.size.interaction.touch} + ${vars.space.stack.regular} * 2 + ${vars.border.width.regular})`,
  },
  "@media": {
    [besideTheSidebar]: {
      vars: { [pageTopVar]: noPageTop },
      flexDirection: "row",
      flexWrap: "wrap",
      alignContent: "flex-start",
    },
  },
});

// On a phone the top bar stays in view while the page scrolls, so the
// menu is always one tap away. The paddings match the header of the
// opened menu, so the close button takes the place of the menu button.
export const topBar = style({
  position: "sticky",
  insetBlockStart: 0,
  zIndex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.stack.regular,
  paddingBlock: vars.space.stack.regular,
  paddingInlineStart: vars.space.screen.compact,
  paddingInlineEnd: vars.space.stack.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  backgroundColor: vars.color.surfaceRaised,
  "@media": {
    [besideTheSidebar]: { display: "none" },
  },
});

// The search and the menu button share the end of the top bar.
export const topBarEnd = style({
  display: "flex",
  flexShrink: 0,
  alignItems: "center",
  gap: vars.space.stack.tight,
});

export const search = style({
  display: "flex",
  flexDirection: "column",
});

// The sidebar is as high as the window, so the actions sit at its bottom,
// and stays in view, so the navigation is reachable on pages that load
// endlessly upward. On a phone the menu of the top bar replaces it.
export const sidebar = style({
  display: "none",
  "@media": {
    [besideTheSidebar]: {
      display: "flex",
      flexDirection: "column",
      gap: vars.space.stack.loose,
      flex: `1 1 ${vars.size.content.sidebar}`,
      position: "sticky",
      insetBlockStart: 0,
      alignSelf: "flex-start",
      blockSize: vars.size.page.minHeight,
      maxBlockSize: vars.size.page.minHeight,
      overflowY: "auto",
      padding: vars.space.screen.compact,
    },
  },
});

// As an item of the top bar the brand would otherwise keep the width of
// its content, so a long name could never shrink to end in an ellipsis.
export const brand = style({
  display: "flex",
  alignItems: "center",
  minInlineSize: 0,
});

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.stack.regular,
  marginBlockStart: "auto",
});

// Beside the sidebar the content draws the edge to it; on a phone the top
// bar draws the edge above it. The content stacks its layers on its own,
// so nothing in it, such as a sticky header, paints over the top bar.
export const content = style({
  flexGrow: 1,
  isolation: "isolate",
  paddingBlock: vars.space.screen.regular,
  paddingInline: vars.space.screen.regular,
  backgroundColor: vars.color.background,
  "@media": {
    [besideTheSidebar]: {
      flex: "999 1 0%",
      minInlineSize: "50%",
      minBlockSize: vars.size.page.minHeight,
      borderInlineStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
      borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
});
