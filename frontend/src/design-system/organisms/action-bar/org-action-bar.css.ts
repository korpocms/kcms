import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Raised above the content that scrolls beneath it, like a toast.
export const bar = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.regular,
  margin: 0,
  minInlineSize: 0,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.surfaceOverlay,
  boxShadow: vars.shadow.l,
});
