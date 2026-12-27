import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A profile reads top to bottom, section by section; it stays as narrow as
// a form, so label and value of a section stay close together.
export const page = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.screen.regular,
  maxWidth: vars.size.content.regular,
});

export const sections = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.section,
  minWidth: 0,
});

// Beside an aside the sections keep the width they have alone.
export const pageWithAside = style({
  maxWidth: `calc(${vars.size.content.regular} + ${vars.size.content.narrow} + ${vars.space.section})`,
});

// Reversed, so the aside, first in reading order, stands at the end of
// the row; once both no longer fit side by side, it wraps above the
// sections and both take the full width.
export const columns = style({
  display: "flex",
  flexDirection: "row-reverse",
  flexWrap: "wrap",
  alignItems: "flex-start",
  gap: vars.space.section,
});

export const aside = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.section,
  flex: `1 1 ${vars.size.content.narrow}`,
  minWidth: 0,
});

// The sections take all room the aside leaves.
export const main = style({
  flex: `999 1 ${vars.size.content.narrow}`,
  minWidth: 0,
});
