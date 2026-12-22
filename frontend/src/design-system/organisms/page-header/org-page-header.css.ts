import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Spans its container, also in a toolbar that lays its parts in a row.
export const header = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  inlineSize: "100%",
});

// The actions wrap below the heading once both no longer fit side by
// side, such as on a phone.
export const row = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.stack.loose,
});

export const heading = style({
  display: "flex",
  flexDirection: "column",
  flex: `1 1 ${vars.size.content.narrow}`,
  gap: vars.space.stack.tight,
  minWidth: 0,
});

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

// Controls such as a view switch stay beside the title as long as both
// fit, so they keep their place at the top of the page.
export const headingBesideControls = style({
  flexBasis: "auto",
});
