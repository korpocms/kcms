import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width from which the app shell leaves its phone layout is
// computed here, as in the app shell: twice the width of the sidebar.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;
const besideTheSidebar = `(min-width: ${twiceTheSidebar})`;

// On a phone one column, the quick ranges first; beside the sidebar the
// exact range on the left and the quick ranges on the right. Only one of
// the two quick range lists is displayed at a time.
export const panel = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  "@media": {
    [besideTheSidebar]: {
      display: "grid",
      gridTemplateColumns: "minmax(0, 1fr) auto",
      alignItems: "start",
      gap: vars.space.element.relaxed,
    },
  },
});

export const section = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: vars.space.stack.regular,
  minWidth: 0,
});

export const apply = style({
  display: "flex",
  justifyContent: "flex-end",
});

export const quickOnPhone = style([
  section,
  {
    "@media": {
      [besideTheSidebar]: { display: "none" },
    },
  },
]);

export const quickBesideTheSidebar = style([
  section,
  {
    display: "none",
    paddingInlineStart: vars.space.element.relaxed,
    borderInlineStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    "@media": {
      [besideTheSidebar]: { display: "flex" },
    },
  },
]);

const list = style({
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const grid = style([
  list,
  {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: vars.space.stack.tight,
  },
]);

export const column = style([
  list,
  {
    display: "flex",
    flexDirection: "column",
  },
]);
