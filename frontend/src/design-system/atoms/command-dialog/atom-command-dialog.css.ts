import { keyframes, type StyleRule, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width from which the app shows its sidebar is computed here, as
// in the app shell: below it, on a phone, the dialog fills the screen.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;
const besideTheSidebar = `(min-width: ${twiceTheSidebar})`;

const fadeIn = keyframes({ from: { opacity: 0 } });
const fadeOut = keyframes({ to: { opacity: 0 } });
const dropIn = keyframes({ from: { opacity: 0, translate: "0 -2%" } });
const dropOut = keyframes({ to: { opacity: 0, translate: "0 -2%" } });

function motion(enter: string, exit: string): StyleRule["selectors"] {
  return {
    "&[data-entering]": {
      animation: `${enter} ${vars.motion.duration.medium} ${vars.motion.easing.enter}`,
    },
    "&[data-exiting]": {
      animation: `${exit} ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
    },
  };
}

const reducedMotion = {
  "(prefers-reduced-motion: reduce)": {
    selectors: {
      "&[data-entering], &[data-exiting]": { animation: "none" },
    },
  },
};

export const overlay = style({
  position: "fixed",
  inset: 0,
  zIndex: 1,
  display: "flex",
  backgroundColor: vars.color.surfaceOverlay,
  selectors: motion(fadeIn, fadeOut),
  "@media": {
    ...reducedMotion,
    [besideTheSidebar]: {
      alignItems: "flex-start",
      justifyContent: "center",
      // The panel keeps a distance from the edges of the window, more
      // above it, so it sits near the top where the eye looks first.
      paddingBlock: `calc(${vars.space.element.spacious} * 2)`,
      paddingInline: vars.space.element.spacious,
      backgroundColor: vars.color.scrim,
    },
  },
});

export const modal = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minHeight: 0,
  backgroundColor: vars.color.surfaceOverlay,
  color: vars.color.onSurface,
  outline: "none",
  "@media": {
    [besideTheSidebar]: {
      flex: "0 1 auto",
      width: "100%",
      maxWidth: vars.size.content.regular,
      maxHeight: "100%",
      border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
      borderRadius: vars.radius.l,
      boxShadow: vars.shadow.l,
      overflow: "hidden",
      selectors: motion(dropIn, dropOut),
    },
    ...reducedMotion,
  },
});

export const dialog = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minHeight: 0,
  outline: "none",
});
