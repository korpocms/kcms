import { style } from "@vanilla-extract/css";
import { vars } from "../tokens/contract.css.ts";

export const sample = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.element.relaxed,
});

// The focus ring as every control draws it. Only one element of a page
// has the focus, so a real one would show in one of the two themes only.
export const focusRing = style({
  borderRadius: vars.radius.m,
  outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
  outlineOffset: vars.focus.offset,
});

// The full width, so the rows keep the width they have on a page instead
// of shrinking to their names.
export const people = style({
  alignSelf: "stretch",
});

// The surfaces of a page: a card on the ground, with a muted surface on it.
export const ground = style({
  alignSelf: "stretch",
  padding: vars.space.element.relaxed,
  backgroundColor: vars.color.ground,
});

export const card = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  boxShadow: vars.shadow.m,
});

export const mutedSurface = style({
  padding: vars.space.element.relaxed,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
});
