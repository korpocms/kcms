import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { besideTheSideCard, besideTheSidebar } from "../../tokens/media.ts";
import { noPageTop, pageTopVar } from "../../tokens/sticky-top.css.ts";

// On a phone the top bar stands above the content, and together they fill
// the window. From the width of the sidebar and a narrow column on, the
// sidebar and the content share a row.
// On a phone what sticks in the content stops below the top bar: the menu
// button, the paddings around it, and the edge below.
export const shell = style({
  display: "flex",
  flexDirection: "column",
  minBlockSize: vars.size.page.minHeight,
  backgroundColor: vars.color.ground,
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
  backgroundColor: vars.color.ground,
  "@media": {
    [besideTheSidebar]: { display: "none" },
  },
});

export const topBarEnd = style({
  display: "flex",
  flexShrink: 0,
  alignItems: "center",
});

// The search's button gives way to the menu, which shows it, but keeps
// listening for its keyboard shortcut; what it opens is drawn over the
// page, outside this element.
export const hiddenSearch = style({
  display: "none",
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

// The page and the record panel beside it share the room next to the
// sidebar; on a phone the page fills the window below the top bar.
export const page = style({
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.screen.compact,
  flexGrow: 1,
  minInlineSize: 0,
  "@media": {
    [besideTheSidebar]: {
      flex: "999 1 0%",
      minInlineSize: "50%",
      paddingBlock: vars.space.screen.compact,
      paddingInlineEnd: vars.space.screen.compact,
    },
  },
});

// Beside the sidebar the page is a card on the ground of the window; on a
// phone it fills the width below the top bar. The content stacks its
// layers on its own, so nothing in it, such as a sticky header, paints
// over the top bar or the record panel.
export const content = style({
  flex: 1,
  minInlineSize: 0,
  isolation: "isolate",
  paddingBlock: vars.space.screen.regular,
  paddingInline: vars.space.screen.regular,
  backgroundColor: vars.color.background,
  "@media": {
    [besideTheSidebar]: {
      minBlockSize: `calc(${vars.size.page.minHeight} - 2 * ${vars.space.screen.compact})`,
      borderRadius: vars.radius.l,
      boxShadow: `0 0 0 ${vars.border.width.regular} ${vars.color.outlineSubtle}, ${vars.shadow.s}`,
    },
  },
});

// While a record panel takes the page's place, the page stays mounted,
// so its scroll position, filters, and typed search survive.
export const contentHidden = style({
  display: "none",
});

// The slot of the record panel: empty, it takes no room; holding a panel,
// it keeps the panel in view at the height of the window while the page
// scrolls. Only windows wide enough draw a panel into it.
export const recordSlot = style({
  display: "none",
  "@media": {
    [besideTheSideCard]: {
      selectors: {
        "&:not(:empty)": {
          display: "flex",
          flex: `0 0 ${vars.size.content.sideCard}`,
          position: "sticky",
          insetBlockStart: vars.space.screen.compact,
          blockSize: `calc(${vars.size.page.minHeight} - 2 * ${vars.space.screen.compact})`,
        },
      },
    },
  },
});

export const recordSlotExpanded = style({
  "@media": {
    [besideTheSideCard]: {
      selectors: {
        "&:not(:empty)": { flex: "1 1 auto", minInlineSize: 0 },
      },
    },
  },
});
