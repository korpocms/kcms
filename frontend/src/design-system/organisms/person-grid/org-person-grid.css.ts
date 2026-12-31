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

// As many columns as fit cards at least as wide as a short menu, so a
// name below the picture still has room.
export const cards = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${vars.size.menu.minWidth}), 1fr))`,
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
  flexDirection: "column",
  minBlockSize: vars.size.avatarLarge,
  overflow: "hidden",
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.card,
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

// The picture is a band across the top, so faces are the first thing a
// card shows while a row of cards stays short enough to scan.
export const picture = style({
  position: "relative",
  display: "flex",
  flex: "none",
  inlineSize: "100%",
  blockSize: vars.size.avatarLarge,
  backgroundColor: vars.color.surfaceMuted,
});

export const pictureCorner = style({
  position: "absolute",
  insetBlockEnd: vars.space.element.compact,
  insetInlineStart: vars.space.element.compact,
  display: "flex",
  pointerEvents: "none",
});

export const cardText = style({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  justifyContent: "flex-start",
  alignItems: "flex-start",
  gap: vars.space.stack.tight,
  minWidth: 0,
  padding: vars.space.element.regular,
});

export const badges = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.tight,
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
  padding: vars.space.stack.regular,
  borderRadius: vars.radius.m,
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

// The person open beside the grid, such as in a record panel; declared
// after card and row, so it wins over their own background. A ring
// inside the edge marks it also without telling colours apart. It is
// the last layer, so the picture band of a card does not cover it.
export const selected = style({
  backgroundColor: vars.color.selected,
  selectors: {
    "&:hover": { backgroundColor: vars.color.selectedHover },
  },
  "::after": {
    content: '""',
    position: "absolute",
    inset: 0,
    borderRadius: "inherit",
    outline: `${vars.border.width.strong} solid ${vars.color.primary}`,
    outlineOffset: `calc(-1 * ${vars.border.width.strong})`,
    pointerEvents: "none",
  },
  "@media": {
    "(forced-colors: active)": {
      selectors: { "&::after": { outlineColor: "Highlight" } },
    },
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

// In a flat section, hairlines divide the rows as they do its values.
export const dividedList = style([plainList, { gap: 0 }]);

export const dividedRow = style([
  listRow,
  {
    minBlockSize: vars.size.interaction.regular,
    paddingBlock: vars.space.stack.regular,
    borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    selectors: { "&:first-child": { paddingBlockStart: 0 } },
  },
]);

// A badge stands beside the name, below it where the name takes the line.
export const dividedText = style({
  flexDirection: "row",
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: vars.space.element.compact,
});

// Above the link that covers the row, so a press on it reaches it.
export const rowAction = style({
  position: "relative",
  display: "flex",
  flexShrink: 0,
  marginInlineStart: "auto",
});
