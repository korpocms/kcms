import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const card = style({
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surface,
});

// Keeps the description clear of the switch at the end of the row.
export const description = style({
  paddingInlineEnd: `calc(${vars.size.icon.s} + ${vars.size.icon.s} + ${vars.space.element.regular})`,
  selectors: {
    "&:empty": { display: "none" },
  },
});
