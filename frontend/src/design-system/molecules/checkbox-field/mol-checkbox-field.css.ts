import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const messages = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  // Lines hint and error up with the label, past the box and the gap.
  paddingInlineStart: `calc(${vars.size.icon.s} + ${vars.space.element.compact})`,
  selectors: {
    "&:empty": { display: "none" },
  },
});
