import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { items } from "../menu/atom-menu.css.ts";

export const choice = style([items.default, { gap: vars.space.stack.regular }]);

// Holds the place of the tick, so the labels of all choices line up.
export const mark = style({
  display: "inline-flex",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  color: vars.color.primary,
});
