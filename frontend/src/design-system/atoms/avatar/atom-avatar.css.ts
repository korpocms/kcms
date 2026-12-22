import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const avatar = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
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

export const sizes = styleVariants({
  s: {
    inlineSize: vars.size.interaction.compact,
    blockSize: vars.size.interaction.compact,
    fontSize: vars.font.size.label,
    lineHeight: vars.font.lineHeight.label,
  },
  m: { inlineSize: vars.size.avatar, blockSize: vars.size.avatar },
  l: {
    inlineSize: vars.size.avatarLarge,
    blockSize: vars.size.avatarLarge,
    fontSize: vars.font.size.display,
  },
});
