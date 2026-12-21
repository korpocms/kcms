import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const shell = style({
  display: "flex",
  flexDirection: "column",
  minHeight: vars.size.page.minHeight,
  backgroundColor: vars.color.background,
});

// The navigation always takes a row of its own below the name and the
// actions, so the bar looks the same at every width and has room for the
// entries of plugins. In the document it comes before the actions, so
// the keyboard reaches it first.
export const bar = style({
  display: "grid",
  gridTemplateColumns: "1fr auto",
  gridTemplateAreas: '"brand actions" "navigation navigation"',
  alignItems: "center",
  columnGap: vars.space.screen.regular,
  rowGap: vars.space.stack.regular,
  paddingBlock: vars.space.stack.regular,
  paddingInline: vars.space.screen.compact,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  backgroundColor: vars.color.surfaceRaised,
});

export const brand = style({
  gridArea: "brand",
  display: "flex",
  alignItems: "center",
});

export const navigation = style({
  gridArea: "navigation",
});

export const actions = style({
  gridArea: "actions",
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

export const content = style({
  flexGrow: 1,
  paddingBlock: vars.space.screen.regular,
  paddingInline: vars.space.screen.compact,
});
