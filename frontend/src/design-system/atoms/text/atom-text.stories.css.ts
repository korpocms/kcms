import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// As narrow as the sidebar, so a long text in a story has too little room.
export const narrow = style({ inlineSize: vars.size.content.sidebar });

// A block filled with the primary colour, which sets the text colour drawn
// on it.
export const onPrimary = style({
  padding: vars.space.element.compact,
  backgroundColor: vars.color.primary,
  color: vars.color.onPrimary,
});
