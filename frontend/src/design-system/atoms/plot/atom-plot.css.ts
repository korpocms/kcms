import {
  createVar,
  globalStyle,
  style,
  styleVariants,
} from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { PlotColorRole } from "./roles/plot-color-role.ts";

// The element of a plot sets the font of its axes; the plot reads it from
// the computed style, so the canvas draws in the same font as the text.
export const plot = style({
  position: "relative",
  width: "100%",
  height: vars.size.plot,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  color: vars.color.onSurfaceMuted,
  borderRadius: vars.radius.s,
  outline: "none",
  ":focus-visible": {
    outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
    outlineOffset: vars.focus.offset,
  },
});

/**
 * The number of rows of a plot drawn in rows, set on its element.
 */
export const rowCount = createVar();

// A plot in rows, such as a state timeline, grows with its rows; two
// rows more hold the time axis and the room above the first row.
export const rowsPlot = style({
  height: `calc((${rowCount} + 2) * ${vars.size.plotRow})`,
});

// The outline of the cell under the cursor of a heatmap, so the cell the
// readout speaks of stands out.
export const mark = style({
  position: "absolute",
  boxSizing: "border-box",
  border: `${vars.border.width.strong} solid ${vars.color.onSurface}`,
  borderRadius: vars.radius.s,
  pointerEvents: "none",
});

// The parts uPlot builds inside the element, which its own style sheet
// would otherwise place; with the tokens instead of its colours.
globalStyle(`${plot} .uplot, ${plot} .uplot *`, {
  boxSizing: "border-box",
});

globalStyle(`${plot} .u-wrap`, {
  position: "relative",
  userSelect: "none",
});

globalStyle(`${plot} .u-over, ${plot} .u-under, ${plot} .u-axis`, {
  position: "absolute",
});

globalStyle(`${plot} .u-under`, {
  overflow: "hidden",
});

globalStyle(`${plot} canvas`, {
  display: "block",
  position: "relative",
  width: "100%",
  height: "100%",
});

globalStyle(`${plot} .u-cursor-x, ${plot} .u-cursor-pt, ${plot} .u-select`, {
  position: "absolute",
  top: 0,
  left: 0,
  pointerEvents: "none",
});

globalStyle(`${plot} .u-cursor-x`, {
  height: "100%",
  borderRight: `${vars.border.width.regular} solid ${vars.color.outline}`,
});

globalStyle(`${plot} .u-cursor-pt`, {
  borderRadius: vars.radius.full,
  borderStyle: "solid",
  backgroundClip: "padding-box",
});

globalStyle(`${plot} .u-off, ${plot} .u-select`, {
  display: "none",
});

// The readout at the cursor: values first and strong, each keyed by a
// short stroke in its series' colour, the label after it.
export const readout = style({
  position: "absolute",
  top: 0,
  zIndex: 1,
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  minWidth: vars.size.menu.minWidth,
  maxWidth: vars.size.content.narrow,
  paddingBlock: vars.space.stack.regular,
  paddingInline: vars.space.element.regular,
  borderRadius: vars.radius.m,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  backgroundColor: vars.color.surfaceOverlay,
  boxShadow: vars.shadow.m,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  pointerEvents: "none",
  whiteSpace: "nowrap",
});

export const readoutAfter = style({
  marginInlineStart: vars.space.element.regular,
});

export const readoutBefore = style({
  marginInlineEnd: vars.space.element.regular,
});

export const readoutTime = style({
  color: vars.color.onSurfaceMuted,
  fontSize: vars.font.size.eyebrow,
  fontWeight: vars.font.weight.label,
});

export const readoutRows = style({
  display: "grid",
  gridTemplateColumns: "auto auto minmax(0, 1fr)",
  alignItems: "center",
  columnGap: vars.space.element.compact,
  rowGap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const readoutRow = style({
  display: "contents",
});

export const readoutValue = style({
  fontWeight: vars.font.weight.title,
  fontVariantNumeric: "tabular-nums",
  textAlign: "end",
});

export const readoutLabel = style({
  color: vars.color.onSurfaceMuted,
  overflow: "hidden",
  textOverflow: "ellipsis",
});

const key = style({
  display: "inline-block",
  width: vars.size.icon.s,
  height: vars.border.width.strong,
  borderRadius: vars.radius.full,
});

export const keyDashed = style({
  display: "inline-block",
  width: vars.size.icon.s,
  borderTop: `${vars.border.width.strong} dashed ${vars.color.onSurfaceMuted}`,
});

const keyColors: Record<PlotColorRole, string> = {
  series1: vars.chart.series1,
  series2: vars.chart.series2,
  series3: vars.chart.series3,
  series4: vars.chart.series4,
  series5: vars.chart.series5,
  series6: vars.chart.series6,
  series7: vars.chart.series7,
  series8: vars.chart.series8,
  other: vars.chart.other,
  muted: vars.chart.muted,
  passed: vars.chart.passed,
  failed: vars.chart.failed,
  level1: vars.chart.level1,
  level2: vars.chart.level2,
  level3: vars.chart.level3,
  level4: vars.chart.level4,
  level5: vars.chart.level5,
};

export const keys = styleVariants(keyColors, (color) => [
  key,
  { backgroundColor: color },
]);

/**
 * The tokens of the chart colours, by role, for the plot to read their
 * values from the computed style.
 */
export const colorTokens = keyColors;
