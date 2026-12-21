import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const list = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// No wider than a sidebar, each entry takes a row of its own and spans
// it; wider, the entries stand side by side. The basis is larger than the
// list in the first case and negative, and so taken as 0, in the second.
export const item = style({
  display: "flex",
  flexDirection: "column",
  flex: `0 1 calc((${vars.size.content.sidebar} - 100%) * 999)`,
  whiteSpace: "nowrap",
});
