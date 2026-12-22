import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A dashed frame without fill around one centred line of small text.
export const zone = style({
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} dashed ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  textAlign: "center",
  color: vars.color.onSurfaceMuted,
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
});

export const dragOver = style({
  borderColor: vars.color.primary,
  backgroundColor: vars.color.selected,
});

// The texts inside take the colour of the selected container.
globalStyle(`${zone}${dragOver} *`, { color: vars.color.onSelected });

// Texts keep their contrast; only the picker button looks disabled.
export const disabled = style({
  cursor: "not-allowed",
});

export const content = style({
  selectors: {
    [`${dragOver} &`]: { visibility: "hidden" },
  },
});

// Keeps the limit on the line and wraps it as a whole on narrow screens.
export const limit = style({
  display: "inline-block",
  "::before": {
    content: '"·" / ""',
    marginInline: vars.space.stack.tight,
  },
});

// Laid over the hidden content, so the zone keeps its size.
export const dropText = style({
  position: "absolute",
  inset: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: vars.space.element.regular,
});
