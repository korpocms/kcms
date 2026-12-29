import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { sectionWithBlock, sectionHeader } from "../section/org-section.css.ts";

// The markers keep their colours on the flat section.
export const section = sectionWithBlock;

export const header = sectionHeader;

// The filter measures its own width to shrink to its icon, so it has none
// of its own: it takes the room the title leaves, and at least a button's.
// A plain filter menu, narrower than that room, sits at its end.
export const headerFilter = style({
  flex: "1 1 0",
  minWidth: vars.size.interaction.regular,
  textAlign: "end",
});

export const list = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// The marker column holds the round marker and the line down to the next.
export const entry = style({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  columnGap: vars.space.element.regular,
});

export const rail = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
});

export const line = style({
  flex: 1,
  inlineSize: vars.border.width.strong,
  minBlockSize: vars.space.stack.regular,
  backgroundColor: vars.color.outlineSubtle,
  selectors: { [`${entry}:last-child &`]: { backgroundColor: "transparent" } },
});

const marker = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  inlineSize: vars.size.interaction.regular,
  blockSize: vars.size.interaction.regular,
  borderRadius: vars.radius.full,
  border: `${vars.border.width.strong} solid`,
  backgroundColor: vars.color.surface,
});

export const markers = styleVariants({
  primary: [marker, { borderColor: vars.color.primary }],
  success: [marker, { borderColor: vars.color.success }],
  danger: [marker, { borderColor: vars.color.danger }],
  neutral: [marker, { borderColor: vars.color.outlineSubtle }],
});

// The icon inherits the colour, which contrasts with the fill.
export const filledMarkers = styleVariants({
  primary: [
    marker,
    {
      borderColor: vars.color.primary,
      backgroundColor: vars.color.primary,
      color: vars.color.onPrimary,
    },
  ],
  success: [
    marker,
    {
      borderColor: vars.color.success,
      backgroundColor: vars.color.success,
      color: vars.color.onSuccess,
    },
  ],
  danger: [
    marker,
    {
      borderColor: vars.color.danger,
      backgroundColor: vars.color.danger,
      color: vars.color.onDanger,
    },
  ],
  neutral: [
    marker,
    {
      borderColor: vars.color.outlineSubtle,
      backgroundColor: vars.color.outlineSubtle,
      color: vars.color.onSurface,
    },
  ],
});

// Without the card, such as when the page itself frames the steps.
export const plain = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

// Today: a filled dot on the line and a rule across, like the now line of
// a calendar, so upcoming entries stand apart from past ones.
export const nowRail = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: vars.space.stack.tight,
  inlineSize: vars.size.interaction.regular,
});

export const nowDot = style({
  inlineSize: vars.size.icon.s,
  blockSize: vars.size.icon.s,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.primary,
});

export const nowBody = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
  paddingBlockEnd: vars.space.element.relaxed,
  "::after": {
    content: "''",
    flex: 1,
    borderBlockStart: `${vars.border.width.strong} solid ${vars.color.primary}`,
  },
});

export const body = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  paddingBlockEnd: vars.space.element.spacious,
});

// The quiet date link takes the small muted type of the line it sits in.
export const meta = style({
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
});

export const titleRow = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.regular,
});
