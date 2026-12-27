import { style } from "@vanilla-extract/css";
import { besideTheSidebar } from "../../tokens/media.ts";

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
