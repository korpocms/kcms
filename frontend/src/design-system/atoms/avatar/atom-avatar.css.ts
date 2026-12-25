import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const avatar = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  overflow: "hidden",
  // A squircle shows more of the photo than a circle. Percentages keep the
  // shape the same at every size; browsers without corner-shape get a
  // rounded square that comes close.
  borderRadius: "30%",
  "@supports": {
    "(corner-shape: squircle)": {
      borderRadius: "50%",
      cornerShape: "squircle",
    },
  },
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
  // The box sets the size and clips the corners, so no shape of its own.
  fill: {
    inlineSize: "100%",
    blockSize: "100%",
    borderRadius: 0,
    fontSize: vars.font.size.display,
    "@supports": { "(corner-shape: squircle)": { borderRadius: 0 } },
  },
});

// Takes the avatar's size and shape, so the focus ring follows its corners.
export const button = style({
  padding: 0,
  border: "none",
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});
