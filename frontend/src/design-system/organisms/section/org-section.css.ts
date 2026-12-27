import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The flat sections of a page or record share one heading row, so they
// read as siblings. No frame of their own: they sit on the page card or
// in the record panel, where a frame would read as a card in a card.
export const sectionFrame = style({
  display: "flex",
  flexDirection: "column",
});

// As tall as a control, so a quiet action beside the title leaves the
// row's height alone; the hairline below sets the title off its content.
export const sectionHeader = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
  minHeight: vars.size.interaction.regular,
  paddingBlockEnd: vars.space.stack.tight,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

// Content that is no hairline row, such as a text or a timeline, keeps
// the distance a row's padding would give it from the hairline.
export const sectionWithBlock = style([
  sectionFrame,
  { gap: vars.space.element.regular },
]);
