import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The card fills the slot the frame keeps beside the page; its body
// scrolls on its own, so the title and the footer stay in view.
export const card = style({
  display: "flex",
  flexDirection: "column",
  blockSize: "100%",
  minBlockSize: 0,
  backgroundColor: vars.color.background,
  color: vars.color.onSurface,
  borderRadius: vars.radius.l,
  boxShadow: `0 0 0 ${vars.border.width.regular} ${vars.color.outlineSubtle}, ${vars.shadow.m}`,
  outline: "none",
});

export const header = style({
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.element.compact,
  paddingBlock: vars.space.element.relaxed,
  paddingInline: vars.space.element.spacious,
  paddingInlineEnd: vars.space.element.regular,
});

export const titles = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  flex: 1,
  minInlineSize: 0,
  paddingBlockStart: vars.space.stack.tight,
});

export const title = style({
  margin: 0,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.title,
  fontWeight: vars.font.weight.title,
  lineHeight: vars.font.lineHeight.title,
  letterSpacing: vars.font.letterSpacing.title,
  outline: "none",
});

export const glyphs = style({
  display: "flex",
  flexShrink: 0,
  gap: vars.space.stack.tight,
});

// Several sections in one body keep the same distance as on a page.
export const body = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  flex: 1,
  minBlockSize: 0,
  overflowY: "auto",
  paddingInline: vars.space.element.spacious,
  paddingBlockEnd: vars.space.element.spacious,
});

// Expanded, the record takes the width of the page, and its body the
// readable width of a page.
export const expandedBody = style({
  paddingInline: `calc(${vars.space.element.spacious} * 2)`,
});

export const footer = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.element.relaxed,
  paddingInline: vars.space.element.spacious,
  borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const description = style({
  margin: 0,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurfaceMuted,
});
