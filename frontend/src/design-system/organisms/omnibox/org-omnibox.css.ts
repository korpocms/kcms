import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width from which the app shows its sidebar is computed here, as
// in the app shell: below it, on a phone, the omnibox fills the screen.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;
const besideTheSidebar = `(min-width: ${twiceTheSidebar})`;

export const panel = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minHeight: 0,
});

// On a phone the query sits in a field beside the cancel button; beside
// the sidebar it spans the top of the panel above a line.
export const header = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
  paddingBlock: vars.space.stack.regular,
  paddingInlineStart: vars.space.element.relaxed,
  paddingInlineEnd: vars.space.stack.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  "@media": {
    [besideTheSidebar]: {
      paddingBlock: vars.space.element.compact,
      paddingInline: vars.space.element.spacious,
    },
  },
});

export const inputBox = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.tight,
  flex: 1,
  minWidth: 0,
  minHeight: vars.size.interaction.touch,
  paddingInline: vars.space.element.compact,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  selectors: {
    "&:focus-within": {
      borderColor: vars.color.focusRing,
    },
  },
  "@media": {
    [besideTheSidebar]: {
      minHeight: 0,
      paddingInline: 0,
      border: "none",
      backgroundColor: "transparent",
    },
  },
});

export const cancel = style({
  display: "flex",
  flexShrink: 0,
  "@media": {
    [besideTheSidebar]: { display: "none" },
  },
});

// The results scroll on their own, so the query and the footer stay.
export const body = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.spacious,
  flex: 1,
  minHeight: 0,
  overflowY: "auto",
  paddingBlock: vars.space.element.relaxed,
  paddingInline: vars.space.stack.regular,
  "@media": {
    [besideTheSidebar]: {
      paddingInline: vars.space.element.compact,
    },
  },
});

export const list = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
  outline: "none",
});

export const hintGroup = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  paddingInline: vars.space.stack.regular,
});

export const chips = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.regular,
});

export const example = style({
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.element.compact,
  marginInline: vars.space.stack.regular,
  padding: vars.space.element.regular,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
});

export const exampleText = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  minWidth: 0,
});

export const problem = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.compact,
  marginInline: vars.space.stack.regular,
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
});

export const problemText = style({
  display: "flex",
  flexDirection: "column",
  flex: "1 1 0%",
  minWidth: vars.size.menu.minWidth,
});

export const message = style({
  paddingInline: vars.space.stack.regular,
  paddingBlock: vars.space.element.relaxed,
  textAlign: "center",
});

// A note under the title of a section lines up with its results.
export const sectionNote = style({
  paddingInline: vars.space.element.compact,
});

export const placeholders = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
  paddingInline: vars.space.element.compact,
});

export const placeholderRow = style({
  display: "flex",
  flexDirection: "column",
  minHeight: vars.size.interaction.regular,
  justifyContent: "center",
});

// The keys only help with a keyboard, so a phone leaves them out.
export const footer = style({
  display: "none",
  "@media": {
    [besideTheSidebar]: {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: vars.space.element.relaxed,
      paddingBlock: vars.space.element.compact,
      paddingInline: vars.space.element.spacious,
      borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
});

export const footerHint = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

export const footerSpacer = style({
  flex: 1,
});
