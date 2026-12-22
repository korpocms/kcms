import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const avatar = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  inlineSize: vars.size.avatar,
  blockSize: vars.size.avatar,
  overflow: "hidden",
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.selected,
  color: vars.color.onSelected,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.title,
  fontWeight: vars.font.weight.title,
  lineHeight: vars.font.lineHeight.title,
  objectFit: "cover",
});
