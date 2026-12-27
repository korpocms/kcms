import { style } from "@vanilla-extract/css";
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
// large button. Positioned for the link that covers it; clips the picture
// to its rounded corners.
export const card = style({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.surface,
  boxShadow: vars.shadow.s,
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}, box-shadow ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": {
      backgroundColor: vars.color.surfaceHover,
      boxShadow: vars.shadow.m,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

// Every cover has the same shape, so the cards line up.
export const cover = style({
  aspectRatio: "4 / 3",
  overflow: "hidden",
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
  borderRadius: vars.radius.l,
  textAlign: "center",
});

export const text = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.stack.tight,
  minWidth: 0,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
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
