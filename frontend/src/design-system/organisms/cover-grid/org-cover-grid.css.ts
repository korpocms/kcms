import { createVar, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// As many columns as fit cards about as wide as a sidebar; a phone shows
// one, as two would leave the covers and titles too small.
export const cards = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${vars.size.content.sidebar}), 1fr))`,
  gap: vars.space.stack.loose,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// The whole card opens its link, so it answers to the pointer as one
// large button, lit like a list row. It has no frame: the rounded cover
// carries the card. Positioned for the link that covers it.
export const card = style({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  padding: vars.space.stack.tight,
  borderRadius: vars.radius.card,
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

// Every cover has the same shape, so the cards line up.
export const cover = style({
  aspectRatio: "4 / 3",
  overflow: "hidden",
  borderRadius: vars.radius.card,
  backgroundColor: vars.color.surfaceMuted,
});

// One large picture with up to two small ones beside it; with fewer, the
// pictures there are fill the cover. Positioned for the badge on it.
export const mosaic = style({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "2fr 1fr",
  gridTemplateRows: "1fr 1fr",
  gap: vars.space.stack.tight,
  backgroundColor: "transparent",
});

export const tile = style({
  minWidth: 0,
  minHeight: 0,
  overflow: "hidden",
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surfaceMuted,
});

// Where a picture sits: alone over the whole cover, large on the left,
// or on the right, over both rows when it is the only small one.
export const tilePlaces = styleVariants({
  whole: { gridRow: "1 / -1", gridColumn: "1 / -1" },
  lead: { gridRow: "1 / -1" },
  tall: { gridRow: "1 / -1" },
  small: {},
});

// A colour band in place of pictures, centred on the light cover.
export const bandCover = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});

// Upright, about as wide as a third of the cover and most of its height,
// its stripes stacked top to bottom.
export const band = style({
  display: "flex",
  flexDirection: "column",
  width: "36%",
  height: "72%",
  overflow: "hidden",
  borderRadius: vars.radius.s,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

/**
 * The height of a stripe in units and its colour, set on its element,
 * as they come from the data and no token holds them.
 */
export const stripeUnits = createVar();
export const stripeColour = createVar();

export const bandStripe = style({
  flexGrow: stripeUnits,
  flexBasis: 0,
  backgroundColor: stripeColour,
});

// A stripe whose colour is not known: left empty with a dashed outline
// until the band is drawn by its own atom.
export const bandStripeMissing = style({
  border: `${vars.border.width.regular} dashed ${vars.color.outline}`,
  backgroundColor: "transparent",
});

// A dark pill, so its text stays legible on any photo.
export const badge = style({
  position: "absolute",
  insetBlockEnd: vars.space.element.compact,
  insetInlineStart: vars.space.element.compact,
  display: "inline-flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.overlay,
  color: vars.color.onScrim,
  pointerEvents: "none",
});

// Where the picture would be: a plus with what pressing the card adds.
export const addCover = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.tight,
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.onSurfaceMuted,
});

// Where the cards of an empty group would be: a dashed frame of a
// cover's size, so the group keeps its place in the grid.
export const emptyCover = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  paddingInline: vars.space.element.relaxed,
  border: `${vars.border.width.regular} dashed ${vars.color.outlineSubtle}`,
  backgroundColor: "transparent",
  textAlign: "center",
});

export const text = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.stack.tight,
  minWidth: 0,
  paddingBlock: vars.space.stack.regular,
  paddingInline: vars.space.stack.tight,
});

// Groups stand apart; a heading stays close to its cards.
export const groups = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
});

export const group = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});
