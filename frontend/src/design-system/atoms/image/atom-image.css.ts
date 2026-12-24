import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ImageFitRole } from "./roles/image-fit-role.ts";

// Fills the box its parent gives it; while the picture loads, the box
// shows a muted surface instead of jumping.
export const image = style({
  display: "block",
  inlineSize: "100%",
  blockSize: "100%",
  backgroundColor: vars.color.surfaceMuted,
});

export const fits = styleVariants<
  Record<ImageFitRole, { objectFit: ImageFitRole }>
>({
  cover: { objectFit: "cover" },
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
