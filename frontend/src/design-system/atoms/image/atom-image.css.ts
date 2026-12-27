import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ImageFitRole } from "./roles/image-fit-role.ts";

// Fills the box its parent gives it.
export const image = style({
  display: "block",
  inlineSize: "100%",
  blockSize: "100%",
});

// While a cropped picture loads, its box shows a muted surface instead of
// jumping; a whole picture leaves its box clear, or the surface would
// show beside a picture of another shape.
export const fits = styleVariants<
  Record<ImageFitRole, { objectFit: ImageFitRole; backgroundColor?: string }>
>({
  cover: { objectFit: "cover", backgroundColor: vars.color.surfaceMuted },
  contain: { objectFit: "contain" },
});

// A picture that opens something shows the pointer and its focus ring
// inside its box, which may be clipped at its edges.
export const button = style({
  display: "block",
  inlineSize: "100%",
  blockSize: "100%",
  padding: 0,
  border: "none",
  background: "none",
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      // Inside the box, apart from its edge, so it stays distinct from
      // a frame around the picture, such as the one of a selected tile.
      outlineOffset: `calc(-3 * ${vars.focus.width})`,
    },
  },
});
