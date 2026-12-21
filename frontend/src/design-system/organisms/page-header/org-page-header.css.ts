import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const header = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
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
