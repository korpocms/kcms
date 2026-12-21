import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const page = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.screen.regular,
});

// A thin line sets each section off from the header or the section above.
export const section = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.screen.regular,
  paddingBlockStart: vars.space.screen.regular,
  borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

// Title and fields stand side by side, one third to two thirds, once the
// section is wider than two narrow columns, and stacked below that. The
// basis is negative, and so taken as 0, above that width, and larger
// than the section below it, so each part takes a row of its own.
const basis = `calc((${vars.size.content.narrow} * 2 - 100%) * 999)`;

export const intro = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  flex: `1 1 ${basis}`,
});

export const fields = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.screen.regular,
  flex: `2 1 ${basis}`,
  minWidth: 0,
});
