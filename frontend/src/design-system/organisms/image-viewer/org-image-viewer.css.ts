import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Media queries accept no CSS variables, so the width from which the
// details stand beside the picture is computed here, as in the app shell:
// twice the width of the sidebar.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;
const besideTheSidebar = `(min-width: ${twiceTheSidebar})`;

// The picture and, when shown, its details: below each other on a phone,
// side by side on a wider screen.
export const stage = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
  blockSize: "100%",
  minBlockSize: 0,
  "@media": {
    [besideTheSidebar]: { flexDirection: "row" },
  },
});

// Scrolls on its own when it holds more than fits; on a phone it takes
// at most half the height, so the picture stays large.
export const details = style({
  display: "flex",
  flexDirection: "column",
  flexShrink: 0,
  gap: vars.space.stack.loose,
  maxBlockSize: "50%",
  overflowY: "auto",
  paddingBlockStart: vars.space.element.relaxed,
  borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  "@media": {
    [besideTheSidebar]: {
      inlineSize: vars.size.content.sidebar,
      maxBlockSize: "none",
      paddingBlockStart: 0,
      paddingInlineStart: vars.space.element.relaxed,
      borderBlockStart: "none",
      borderInlineStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
});

// The picture takes the room the modal leaves between its header and
// footer, whole and centred, also for a portrait photo on a wide screen.
export const picture = style({
  display: "flex",
  flex: 1,
  blockSize: "100%",
  minBlockSize: 0,
  minInlineSize: 0,
  // Vertical scrolling stays with the browser; sideways is a swipe.
  touchAction: "pan-y",
});

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.compact,
  inlineSize: "100%",
});

export const toolbar = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
});
