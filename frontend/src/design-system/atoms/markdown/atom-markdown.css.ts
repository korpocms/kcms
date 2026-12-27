import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const markdown = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  maxInlineSize: vars.size.content.narrow,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  lineHeight: vars.font.lineHeight.body,
  overflowWrap: "anywhere",
});

export const block = style({ margin: 0 });

export const heading = style({
  margin: 0,
  fontSize: vars.font.size.title,
  fontWeight: vars.font.weight.title,
  lineHeight: vars.font.lineHeight.title,
  letterSpacing: vars.font.letterSpacing.title,
});

export const list = style({
  margin: 0,
  paddingInlineStart: vars.space.element.relaxed,
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const quote = style({
  margin: 0,
  paddingInlineStart: vars.space.element.regular,
  borderInlineStart: `${vars.border.width.strong} solid ${vars.color.outlineSubtle}`,
  color: vars.color.onSurfaceMuted,
});

export const strong = style({ fontWeight: vars.font.weight.title });

export const emphasis = style({ fontStyle: "italic" });

export const link = style({
  color: vars.color.primary,
  textDecoration: "underline",
});
