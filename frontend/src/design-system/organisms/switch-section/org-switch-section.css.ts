import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { sectionFrame, sectionHeader } from "../section/org-section.css.ts";

export const section = sectionFrame;

export const header = sectionHeader;

export const noticeRow = style({
  paddingBlockStart: vars.space.element.regular,
});

export const list = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const row = style({
  paddingBlock: vars.space.element.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

// The lines of a row without a switch stand like the label and the
// description of one with a switch.
export const texts = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});
