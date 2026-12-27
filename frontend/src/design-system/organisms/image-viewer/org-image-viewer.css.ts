import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { besideTheSidebar } from "../../tokens/media.ts";

// The picture and, when shown, its details: below each other on a phone,
// side by side on a wider screen.
export const stage = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
  blockSize: "100%",
  minBlockSize: 0,
  "@media": {
    [besideTheSidebar]: { flexDirection: "row" },
  },
});

// Scrolls on its own when it holds more than fits; on a phone it takes
// at most half the height, so the picture stays large.
export const details = style({
  display: "flex",
  flexDirection: "column",
  flexShrink: 0,
  gap: vars.space.stack.loose,
  maxBlockSize: "50%",
  overflowY: "auto",
  paddingBlockStart: vars.space.element.relaxed,
  borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  "@media": {
    [besideTheSidebar]: {
      inlineSize: vars.size.content.sidebar,
      maxBlockSize: "none",
      paddingBlockStart: 0,
      paddingInlineStart: vars.space.element.relaxed,
      borderBlockStart: "none",
      borderInlineStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
});

// The picture takes the room the modal leaves between its header and
// footer, whole and centred, also for a portrait photo on a wide screen.
export const picture = style({
  display: "grid",
  placeItems: "center",
  flex: 1,
  containerType: "size",
  blockSize: "100%",
  minBlockSize: 0,
  minInlineSize: 0,
  // Vertical scrolling stays with the browser; sideways is a swipe.
  touchAction: "pan-y",
});

// Exactly as large as the picture, so the badges sit on its corner and
// not on the empty room beside a picture of another shape.
export const frame = style({
  position: "relative",
  display: "flex",
});

globalStyle(`${frame} > img`, {
  inlineSize: "auto",
  blockSize: "auto",
  maxInlineSize: "100cqi",
  maxBlockSize: "100cqb",
});

export const badges = style({
  position: "absolute",
  insetBlockEnd: vars.space.element.compact,
  insetInlineStart: vars.space.element.compact,
  insetInlineEnd: vars.space.element.compact,
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
  pointerEvents: "none",
});

export const toolbar = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
});
