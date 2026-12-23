import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { sideBySideWidth } from "../../tokens/side-by-side.ts";

export const dashboard = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  minWidth: 0,
});

// As many tiles side by side as fit at two thirds of a sidebar each, two
// on a phone; the tiles of a row share its width.
export const figures = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, calc(${vars.size.content.sidebar} * 2 / 3)), 1fr))`,
  gap: vars.space.stack.regular,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const figure = style({
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
});

// A card like a data section, with the title above its content.
export const panel = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  minWidth: 0,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surfaceRaised,
});

// The content takes nearly all room beside the aside; once the aside no
// longer fits beside a narrow column of content, it wraps below and
// grows to the full width.
export const panelBody = style({
  containerType: "inline-size",
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.loose,
});

export const main = style({
  flex: `999 1 ${vars.size.content.narrow}`,
  alignSelf: "start",
  minWidth: 0,
});

// Beside the content, the aside is exactly as tall as the content: size
// containment keeps its own content from adding height, and the row
// stretches it. Below the content it is as tall as its content, up to a
// plot. Beyond that it scrolls.
export const aside = style({
  flex: `1 1 ${vars.size.content.sidebar}`,
  minWidth: 0,
  overflowY: "auto",
  contain: "size",
  "@container": {
    [`(width < ${sideBySideWidth})`]: {
      contain: "none",
      maxHeight: vars.size.plot,
    },
  },
});
