import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { besideTheSidebar } from "../../tokens/media.ts";

// The note sits close above the options it explains.
export const noted = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

// The two date fields share a row while it holds them, else they stack.
export const dateFields = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.regular,
});

// The rows of the menu, the filters and the ways of showing apart.
export const menuRows = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  minWidth: vars.size.menu.minWidth,
});

export const menuGroup = style({
  display: "flex",
  flexDirection: "column",
});

export const rowSeparator = style({
  height: vars.border.width.regular,
  backgroundColor: vars.color.outlineSubtle,
});

// A section opened in the menu's place, below the button that goes back.
export const openSection = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: vars.space.stack.regular,
});

// The reset ends the rows under a line; a sheet holds it in its footer.
export const resetRow = style({
  display: "none",
  "@media": {
    [besideTheSidebar]: {
      display: "flex",
      flexDirection: "column",
      gap: vars.space.stack.tight,
    },
  },
});
