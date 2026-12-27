import type { StyleRule } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The record panel beside the page and the modal side panel open the
// same records, so their title and their actions sit alike. The end
// leaves less room, since the glyph buttons there carry their own inner
// space, and their glyphs line up with the content's edge.
export const chromeHeader: StyleRule = {
  paddingBlock: vars.space.element.relaxed,
  paddingInlineStart: vars.space.element.spacious,
  paddingInlineEnd: vars.space.element.regular,
};

// A leading block, the title, and the glyph buttons share one centred
// line, so the buttons sit level with a title beside a tall date block.
export const chromeTitleRow: StyleRule = {
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
};

export const chromeTitle: StyleRule = {
  margin: 0,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.title,
  fontWeight: vars.font.weight.title,
  lineHeight: vars.font.lineHeight.title,
  letterSpacing: vars.font.letterSpacing.title,
};

// The hairline keeps the actions apart from content scrolling under them.
export const chromeFooter: StyleRule = {
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.element.relaxed,
  paddingInline: vars.space.element.spacious,
  borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
};
