import {
  keyframes,
  type StyleRule,
  style,
  styleVariants,
} from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { besideTheSidebar } from "../../tokens/media.ts";
import type { ModalPresentationRole } from "./roles/modal-presentation-role.ts";

const fadeIn = keyframes({ from: { opacity: 0 } });
const fadeOut = keyframes({ to: { opacity: 0 } });
const zoomIn = keyframes({ from: { opacity: 0, scale: "96%" } });
const zoomOut = keyframes({ to: { opacity: 0, scale: "96%" } });
// ponytail: slides in from the right only; add mirrored keyframes once the
// app has a right-to-left locale.
const slideIn = keyframes({ from: { translate: "100% 0" } });
const slideOut = keyframes({ to: { translate: "100% 0" } });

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

const reducedMotion: StyleRule["@media"] = {
  "(prefers-reduced-motion: reduce)": {
    selectors: {
      "&[data-entering], &[data-exiting]": { animation: "none" },
    },
  },
};

const overlayBase: StyleRule = {
  position: "fixed",
  inset: 0,
  zIndex: 1,
  display: "flex",
  backgroundColor: vars.color.scrim,
  selectors: motion(fadeIn, fadeOut),
  "@media": reducedMotion,
};

const centered: StyleRule = {
  ...overlayBase,
  alignItems: "center",
  justifyContent: "center",
  padding: vars.space.element.relaxed,
};

export const overlays = styleVariants<Record<ModalPresentationRole, StyleRule>>(
  {
    dialog: centered,
    alert: centered,
    "side-panel": { ...overlayBase, justifyContent: "flex-end" },
    media: centered,
  },
);

const surface: StyleRule = {
  display: "flex",
  flexDirection: "column",
  backgroundColor: vars.color.surfaceOverlay,
  color: vars.color.onSurface,
  boxShadow: vars.shadow.l,
  outline: "none",
};

const centeredModal: StyleRule = {
  ...surface,
  width: "100%",
  maxWidth: vars.size.content.narrow,
  maxHeight: "100%",
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  selectors: motion(zoomIn, zoomOut),
  "@media": reducedMotion,
};

export const modals = styleVariants<Record<ModalPresentationRole, StyleRule>>({
  dialog: centeredModal,
  alert: centeredModal,
  "side-panel": {
    ...surface,
    height: "100%",
    // Between the narrow and the regular content width, and never wider
    // than the screen.
    width: `clamp(${vars.size.content.narrow}, 40%, ${vars.size.content.regular})`,
    maxWidth: "100%",
    borderInlineStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    selectors: motion(slideIn, slideOut),
    "@media": {
      ...reducedMotion,
      // Where the sidebar fits, the panel floats as a card like the record
      // panel beside the page; on a phone it fills the screen's height.
      [besideTheSidebar]: {
        height: `calc(100% - 2 * ${vars.space.element.relaxed})`,
        margin: vars.space.element.relaxed,
        maxWidth: `calc(100% - 2 * ${vars.space.element.relaxed})`,
        border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
        borderRadius: vars.radius.l,
      },
    },
  },
  // As large as the screen allows, so a photo shows in its full size.
  media: {
    ...centeredModal,
    maxWidth: "100%",
    height: "100%",
  },
});

export const dialog = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minHeight: 0,
  outline: "none",
});

export const frame = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minHeight: 0,
});

export const header = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  padding: vars.space.element.spacious,
  paddingBlockEnd: vars.space.element.relaxed,
});

export const titleRow = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
});

export const title = style({
  flex: 1,
  minInlineSize: 0,
  margin: 0,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.title,
  fontWeight: vars.font.weight.title,
  lineHeight: vars.font.lineHeight.title,
});

export const description = style({
  margin: 0,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurfaceMuted,
});

// Several sections in one body, such as a record in a side panel, keep
// the same distance as on a page.
export const body = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  flex: 1,
  minHeight: 0,
  overflowY: "auto",
  paddingInline: vars.space.element.spacious,
  paddingBlock: vars.space.stack.regular,
  outline: "none",
  selectors: {
    "&:focus-visible": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: `calc(${vars.focus.width} * -1)`,
    },
  },
});

export const footer = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: vars.space.element.regular,
  padding: vars.space.element.spacious,
  paddingBlockStart: vars.space.element.relaxed,
});

// The whole modal takes dropped files.
export const dropArea = style({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minHeight: 0,
});

// While files are dragged over the modal, a layer says it takes them: a
// dashed edge and the sign as well as the colour, so it is not told by
// colour alone.
export const dropLayer = style({
  position: "absolute",
  inset: vars.space.element.compact,
  zIndex: 1,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.regular,
  border: `${vars.border.width.strong} dashed ${vars.color.primary}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.selected,
  color: vars.color.onSelected,
  pointerEvents: "none",
});

export const dropGlyph = style({
  width: vars.size.icon.l,
  height: vars.size.icon.l,
});

export const dropLabel = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.title,
  fontWeight: vars.font.weight.title,
  lineHeight: vars.font.lineHeight.title,
});
