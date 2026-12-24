import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A square box, as a tile of a grid gives the picture.
export const box = style({
  inlineSize: vars.size.avatarLarge,
  blockSize: vars.size.avatarLarge,
});
