import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { LinkRole } from "./roles/link-role.ts";

export const base = style({
  fontFamily: vars.font.family.text,
  borderRadius: vars.radius.s,
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

const roleStyles: Record<LinkRole, StyleRule> = {
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: vars.space.stack.regular,
    minHeight: vars.size.interaction.regular,
    paddingBlock: vars.space.stack.tight,
    paddingInline: vars.space.element.relaxed,
    border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    borderRadius: vars.radius.m,
    backgroundColor: vars.color.surface,
    boxShadow: vars.shadow.s,
    color: vars.color.onSurface,
    fontSize: vars.font.size.label,
    fontWeight: vars.font.weight.label,
    lineHeight: vars.font.lineHeight.label,
    textDecoration: "none",
    whiteSpace: "nowrap",
    selectors: {
      "&[data-hovered], &[data-pressed]": {
        backgroundColor: vars.color.surfaceHover,
      },
    },
  },
  // As a quiet glyph-only button: as wide as it is high.
  glyph: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: vars.size.interaction.regular,
    minHeight: vars.size.interaction.regular,
    border: `${vars.border.width.regular} solid transparent`,
    borderRadius: vars.radius.m,
    color: vars.color.onSurface,
    selectors: {
      "&[data-hovered], &[data-pressed]": {
        backgroundColor: vars.color.surfaceHover,
      },
    },
  },
  inline: {
    color: vars.color.primary,
    textDecoration: "underline",
    textDecorationThickness: vars.border.width.regular,
    selectors: {
      "&[data-hovered]": { textDecorationThickness: vars.border.width.strong },
    },
  },
  navigation: {
    display: "inline-flex",
    alignItems: "center",
    gap: vars.space.element.compact,
    minHeight: vars.size.interaction.regular,
    paddingInline: vars.space.element.regular,
    borderRadius: vars.radius.m,
    color: vars.color.onSurfaceMuted,
    fontSize: vars.font.size.label,
    fontWeight: vars.font.weight.label,
    lineHeight: vars.font.lineHeight.label,
    textDecoration: "none",
    transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}, color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
    selectors: {
      "&[data-hovered], &[data-pressed]": {
        backgroundColor: vars.color.surfaceHover,
        color: vars.color.onSurface,
      },
      '&[aria-current="page"]': {
        backgroundColor: vars.color.selected,
        color: vars.color.onSelected,
      },
      '&[aria-current="page"][data-hovered], &[aria-current="page"][data-pressed]':
        { backgroundColor: vars.color.selectedHover },
    },
    "@media": {
      "(prefers-reduced-motion: reduce)": { transition: "none" },
      // A finger needs a larger row than a mouse pointer.
      "(pointer: coarse)": { minHeight: vars.size.interaction.touch },
    },
  },
  quiet: {
    display: "inline-flex",
    alignItems: "center",
    gap: vars.space.stack.tight,
    color: "inherit",
    textDecoration: "none",
    selectors: {
      "&[data-hovered]": { textDecoration: "underline" },
    },
  },
  // As a block it takes the width it is given and ends in an ellipsis,
  // such as a long name in a narrow bar.
  brand: {
    display: "block",
    minInlineSize: 0,
    maxInlineSize: "100%",
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    color: vars.color.onSurface,
    fontSize: vars.font.size.label,
    fontWeight: vars.font.weight.label,
    lineHeight: vars.font.lineHeight.label,
    textDecoration: "none",
    selectors: {
      "&[data-hovered]": { textDecoration: "underline" },
    },
  },
  card: {
    color: vars.color.onSurface,
    fontSize: vars.font.size.label,
    fontWeight: vars.font.weight.label,
    lineHeight: vars.font.lineHeight.label,
    textDecoration: "none",
    // Stretches the click target over the card, so a picture or a
    // nickname opens the page too, and rings the whole card on focus.
    "::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
    },
    selectors: {
      "&[data-focus-visible]": { outline: "none" },
      "&[data-focus-visible]::after": {
        outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
        outlineOffset: vars.focus.offset,
        borderRadius: vars.radius.m,
      },
    },
  },
};

export const roles = styleVariants(roleStyles);

// The glyph before the label does not shrink in a narrow row.
export const leading = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  flexShrink: 0,
});

export const struck = style({ textDecorationLine: "line-through" });
