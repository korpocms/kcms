import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Entries alternate left and right of a line through the markers. The
// two sides share the width equally, so the line stays centred.
export const timeline = style({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  margin: 0,
  padding: 0,
  listStyle: "none",
  "::before": {
    content: "''",
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: "50%",
    borderInlineStart: `${vars.border.width.strong} solid ${vars.color.outlineSubtle}`,
    transform: "translateX(-50%)",
  },
});

export const entry = style({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
  gridTemplateAreas: "'start marker end'",
  alignItems: "start",
  gap: vars.space.stack.regular,
});

export const card = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  padding: vars.space.element.compact,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  boxShadow: vars.shadow.s,
  selectors: {
    [`${entry}:nth-child(odd) > &`]: { gridArea: "end" },
    [`${entry}:nth-child(even) > &`]: { gridArea: "start" },
  },
});

export const heading = style({
  display: "flex",
  flexWrap: "wrap",
  columnGap: vars.space.stack.tight,
});

export const detail = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
});

const marker = style({
  gridArea: "marker",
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
});
