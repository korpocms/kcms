import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { besideTheSidebar } from "../../tokens/media.ts";

export const panel = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.stack.loose,
});

export const sections = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  alignSelf: "stretch",
});

// In a sheet the reset stands in its footer instead.
export const besidePanel = style({
  display: "none",
  "@media": { [besideTheSidebar]: { display: "contents" } },
});

export const sheetActions = style({
  display: "flex",
  justifyContent: "space-between",
  gap: vars.space.stack.regular,
});
