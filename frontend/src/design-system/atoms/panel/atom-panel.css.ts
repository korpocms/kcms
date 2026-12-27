import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import {
  chromeFooter,
  chromeHeader,
  chromeTitle,
  chromeTitleRow,
} from "./panel-chrome.css.ts";

// The card fills the slot the app shell keeps beside the page; its body
// scrolls on its own, so the title and the footer stay in view.
export const card = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minInlineSize: 0,
  blockSize: "100%",
  minBlockSize: 0,
  backgroundColor: vars.color.background,
  color: vars.color.onSurface,
  borderRadius: vars.radius.l,
  boxShadow: `0 0 0 ${vars.border.width.regular} ${vars.color.outlineSubtle}, ${vars.shadow.m}`,
  outline: "none",
});

export const header = style({
  ...chromeTitleRow,
  ...chromeHeader,
});

export const titles = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  flex: 1,
  minInlineSize: 0,
});

export const title = style({
  ...chromeTitle,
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
  gap: vars.space.section,
  flex: 1,
  minBlockSize: 0,
  overflowY: "auto",
  paddingInline: vars.space.element.spacious,
  paddingBlockEnd: vars.space.element.spacious,
});

export const footer = style(chromeFooter);

export const description = style({
  margin: 0,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurfaceMuted,
});
