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

// As many columns as fit cards with a large picture beside a text at
// least as wide as a menu.
export const cards = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, calc(${vars.size.avatarLarge} + ${vars.size.menu.minWidth})), 1fr))`,
  gap: vars.space.stack.loose,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// The whole card opens the person's page, so it answers to the pointer
// as one large button. Positioned for the link that covers it; clips the
// picture to its rounded corners.
export const card = style({
  position: "relative",
  display: "flex",
  minBlockSize: vars.size.avatarLarge,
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

// The picture stays square at the card's top start corner; a card taller
// than it, such as with a long name, leaves room below instead of
// cropping the picture.
export const picture = style({
  position: "relative",
  display: "flex",
  flex: "none",
  inlineSize: vars.size.avatarLarge,
  blockSize: vars.size.avatarLarge,
});

// A ring in the card's colour sets the badge off the initials, which
// share its tint.
export const pictureCorner = style({
  position: "absolute",
  insetBlockEnd: vars.space.element.compact,
  insetInlineStart: vars.space.element.compact,
  display: "flex",
  borderRadius: vars.radius.full,
  boxShadow: `0 0 0 ${vars.border.width.regular} ${vars.color.surface}`,
  pointerEvents: "none",
});

export const cardText = style({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "flex-start",
  gap: vars.space.stack.tight,
  minWidth: 0,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
});

export const highlight = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
});

// Rows hold the name and detail side by side with the picture, so they
// need wider columns than cards.
export const rows = style([
  cards,
  {
    gridTemplateColumns: `repeat(auto-fill, minmax(${vars.size.content.sidebar}, 1fr))`,
  },
]);

// Like a card, the whole row opens the person's page.
export const row = style({
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const rowText = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  minWidth: 0,
});

// Inside a card the rows stack without a frame of their own.
export const plainList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const listRow = style({
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
});

// A nickname with matched parts takes the muted body text style that a
// plain nickname gets from its text atom.
export const highlightedNickname = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurfaceMuted,
});
