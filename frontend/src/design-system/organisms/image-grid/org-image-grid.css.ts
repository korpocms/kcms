import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const grid = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
});

export const group = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

// As many columns as fit tiles of about the size of a large avatar, at
// least three on a phone.
export const tiles = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(min(30%, ${vars.size.avatarLarge}), 1fr))`,
  gap: vars.space.stack.regular,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// A square, so the grid stays calm whatever the photos' shapes; the
// picture is cropped to it. Positioned for the checkbox and badge on it.
export const tile = style({
  position: "relative",
  aspectRatio: "1",
  overflow: "hidden",
  borderRadius: vars.radius.m,
  outline: `${vars.border.width.strong} solid transparent`,
  outlineOffset: `calc(-1 * ${vars.border.width.strong})`,
  selectors: {
    "&:has([data-selected])": { outlineColor: vars.color.primary },
    // Outside the tile, so the ring stands against the page rather than
    // the photo, and apart from the frame of a selected tile.
    "&:has([aria-current])": {
      outlineColor: vars.color.primary,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    // Forced colours modes keep outlines; the system highlight marks the
    // selected and the open picture like other chosen items.
    "(forced-colors: active)": {
      selectors: {
        "&:has([data-selected]), &:has([aria-current])": {
          outlineColor: "Highlight",
        },
      },
    },
  },
});

export const preview = style({
  aspectRatio: "4 / 3",
  overflow: "hidden",
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
});

// The checkbox sits on a surface in the top corner, so it stays legible
// on any photo; its own area is large enough to tap.
export const select = style({
  position: "absolute",
  insetBlockStart: vars.space.element.compact,
  insetInlineStart: vars.space.element.compact,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surface,
  boxShadow: vars.shadow.s,
});

export const badge = style({
  position: "absolute",
  insetBlockEnd: vars.space.element.compact,
  insetInlineStart: vars.space.element.compact,
  insetInlineEnd: vars.space.element.compact,
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
  pointerEvents: "none",
});
