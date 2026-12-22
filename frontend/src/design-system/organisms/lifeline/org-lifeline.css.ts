import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const section = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surfaceRaised,
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
});

export const list = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// The marker column holds the round marker and the line down to the next.
export const entry = style({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  columnGap: vars.space.element.regular,
});

export const rail = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
});

export const line = style({
  flex: 1,
  inlineSize: vars.border.width.strong,
  minBlockSize: vars.space.stack.regular,
  backgroundColor: vars.color.outlineSubtle,
  selectors: { [`${entry}:last-child &`]: { backgroundColor: "transparent" } },
});

const marker = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  inlineSize: vars.size.interaction.regular,
  blockSize: vars.size.interaction.regular,
  borderRadius: vars.radius.full,
  border: `${vars.border.width.strong} solid`,
  backgroundColor: vars.color.surface,
});

export const markers = styleVariants({
  primary: [marker, { borderColor: vars.color.primary }],
  success: [marker, { borderColor: vars.color.success }],
  neutral: [marker, { borderColor: vars.color.outlineSubtle }],
});

export const body = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  paddingBlockEnd: vars.space.element.relaxed,
});

export const titleRow = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.regular,
});
