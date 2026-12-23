import { style } from "@vanilla-extract/css";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width from which the app shows its sidebar is computed here, as
// in the app shell.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;
const besideTheSidebar = `(min-width: ${twiceTheSidebar})`;

export const onWide = style({
  display: "none",
  "@media": {
    [besideTheSidebar]: { display: "block" },
  },
});

export const onPhone = style({
  display: "flex",
  "@media": {
    [besideTheSidebar]: { display: "none" },
  },
});
