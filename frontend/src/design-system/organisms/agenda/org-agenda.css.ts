import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Entries stand apart by space, not by lines or a frame: the page card
// around them is frame enough.
export const agenda = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const entry = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  padding: vars.space.stack.regular,
  borderRadius: vars.radius.m,
});

// Past entries stay readable; the tint only sets them back.
export const mutedEntry = style({ backgroundColor: vars.color.surfaceMuted });

// An entry that opens in place answers to the pointer as a whole, like
// one large button around its link.
export const openableEntry = style({
  cursor: "pointer",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

// A small calendar leaf: weekday over day, in a rounded block.
export const date = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  minInlineSize: vars.size.interaction.touch,
  paddingBlock: vars.space.stack.tight,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
  selectors: {
    // A past entry is tinted itself; its leaf turns light to stay apart.
    [`${mutedEntry} > &`]: { backgroundColor: vars.color.surface },
  },
});

export const details = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  minWidth: 0,
});

export const titleLine = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.tight,
});

export const badgeList = style({
  display: "inline-flex",
  flexWrap: "wrap",
  gap: vars.space.stack.tight,
});

export const marker = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
  paddingInline: vars.space.element.regular,
});

export const markerLine = style({
  flex: 1,
  borderBlockStart: `${vars.border.width.strong} solid ${vars.color.primary}`,
});

export const empty = style({
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} dashed ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  textAlign: "center",
});

// Inside another card, such as a data section, the empty agenda drops
// its dashed frame, so frames do not nest.
export const plain = style({
  border: "none",
  borderRadius: 0,
  backgroundColor: "transparent",
});
