import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// List and details sit side by side while both fit their narrow content
// width, and stack otherwise, without a breakpoint of their own.
export const page = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${vars.size.content.narrow}), 1fr))`,
  alignItems: "start",
  gap: vars.space.stack.loose,
});

export const navigation = style({ gridColumn: "1 / -1" });

export const master = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

export const detail = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
});
