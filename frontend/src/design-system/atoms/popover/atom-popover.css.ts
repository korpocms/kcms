import { keyframes, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width from which the app shell leaves its phone layout is
// computed here, as in the app shell: twice the width of the sidebar.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;
const besideTheSidebar = `(min-width: ${twiceTheSidebar})`;

export const trigger = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.regular,
  minHeight: vars.size.interaction.regular,
  paddingBlock: vars.space.stack.tight,
  paddingInlineStart: vars.space.element.regular,
  paddingInlineEnd: vars.space.element.compact,
  // A transparent border keeps the edge visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

const secondary = {
  backgroundColor: vars.color.surface,
  borderColor: vars.color.outlineSubtle,
  color: vars.color.onSurface,
  selectors: {
    "&[data-hovered], &[data-pressed], &[aria-expanded='true']": {
      backgroundColor: vars.color.surfaceHover,
    },
  },
};

// The colours of the trigger: primary for the one main choice of a page,
// secondary like a secondary button, changed like secondary but tinted
// like an active filter menu, because a value off its default is easy to
// forget.
export const triggerRoles = styleVariants({
  primary: {
    backgroundColor: vars.color.primary,
    color: vars.color.onPrimary,
    selectors: {
      "&[data-hovered], &[data-pressed], &[aria-expanded='true']": {
        backgroundColor: vars.color.primaryHover,
      },
    },
  },
  secondary,
  changed: { ...secondary, color: vars.color.primary },
});

export const icon = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const chevron = icon;

const appear = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const popover = style({
  maxWidth: "100%",
  backgroundColor: vars.color.surfaceOverlay,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.m,
  outline: "none",
  selectors: {
    "&[data-entering]": {
      animation: `${appear} ${vars.motion.duration.short} ${vars.motion.easing.enter}`,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": {
      selectors: { "&[data-entering]": { animation: "none" } },
    },
  },
});

// Narrow holds one column; wide holds two, and on a phone spans the screen.
export const popoverWidths = styleVariants({
  narrow: [popover, { width: vars.size.content.narrow }],
  wide: [
    popover,
    {
      // React Aria keeps a popover a little away from the screen's edges,
      // so on a phone the panel leaves a margin on both sides.
      width: `calc(100% - ${vars.space.stack.loose} * 2)`,
      "@media": {
        [besideTheSidebar]: {
          width: `calc(${vars.size.content.narrow} + ${vars.size.content.sidebar})`,
        },
      },
    },
  ],
});

export const dialog = style({
  padding: vars.space.element.relaxed,
  maxHeight: "inherit",
  overflowY: "auto",
  outline: "none",
});

// The labels share one cell, so the cell is as wide as the widest.
export const labelSlot = style({
  display: "grid",
  justifyItems: "start",
});

export const labelStack = style({
  gridArea: "1 / 1",
});

export const labelReserve = style({
  gridArea: "1 / 1",
  visibility: "hidden",
});

// A sheet from the bottom of the screen over a dimmed page, as tall as
// its content up to most of the screen, so the page stays in sight above.
export const sheetOverlay = style({
  position: "fixed",
  inset: 0,
  zIndex: 1,
  display: "flex",
  flexDirection: "column",
  justifyContent: "flex-end",
  backgroundColor: vars.color.scrim,
});

const rise = keyframes({ from: { translate: "0 100%" } });

export const sheet = style({
  display: "flex",
  flexDirection: "column",
  maxHeight: "90%",
  backgroundColor: vars.color.surfaceOverlay,
  borderStartStartRadius: vars.radius.l,
  borderStartEndRadius: vars.radius.l,
  boxShadow: vars.shadow.m,
  outline: "none",
  selectors: {
    "&[data-entering]": {
      animation: `${rise} ${vars.motion.duration.medium} ${vars.motion.easing.enter}`,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": {
      selectors: { "&[data-entering]": { animation: "none" } },
    },
  },
});

// The header and footer stay in view; only the body scrolls.
export const sheetDialog = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minHeight: 0,
  outline: "none",
});

export const sheetHeader = style({
  padding: vars.space.element.relaxed,
  paddingBlockEnd: vars.space.stack.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const sheetTitle = style({
  margin: 0,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.title,
  lineHeight: vars.font.lineHeight.title,
  fontWeight: vars.font.weight.title,
});

export const sheetBody = style({
  flex: 1,
  minHeight: 0,
  overflowY: "auto",
  padding: vars.space.element.relaxed,
});

export const sheetFooter = style({
  padding: vars.space.element.compact,
  borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});
