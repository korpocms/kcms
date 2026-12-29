import { brandRamps } from "../primitives/brand.ts";
import {
  amber,
  blue,
  green,
  leaf,
  orange,
  pink,
  red,
  teal,
} from "../primitives/color.ts";
import { neutral } from "../primitives/neutral.ts";

/**
 * The colours of the marks of a chart, per theme: lines, areas, and
 * cells, never text. Text in and around a chart uses the text tokens.
 */
export type ChartColorValues = {
  /**
   * The categorical slots, in a fixed order: the first series takes
   * series1, the second series2, and so on. The order keeps neighbours
   * apart for colour-blind readers too; do not reorder it without
   * validating the palette again.
   */
  readonly series1: string;
  readonly series2: string;
  readonly series3: string;
  readonly series4: string;
  readonly series5: string;
  readonly series6: string;
  readonly series7: string;
  readonly series8: string;
  /** The series that sums up the rest, such as all other operations. */
  readonly other: string;
  /** A series set back so that a highlighted one stands out. */
  readonly muted: string;
  /** A check that passed: the success colour. */
  readonly passed: string;
  /** A check that failed: the danger colour. */
  readonly failed: string;
  /**
   * The steps of the sequential ramp, one hue from the least to the
   * most, such as the count of a heatmap cell: level1 lies nearest to the
   * surface, level5 farthest from it, so the ramp turns round in the
   * dark theme.
   */
  readonly level1: string;
  readonly level2: string;
  readonly level3: string;
  readonly level4: string;
  readonly level5: string;
};

// The categorical slots follow the reference palette of the data
// visualisation guide, with violet, amber, and red taken from the design
// system's own ramps. The violet is fixed and does not follow the brand,
// which could look like another series.
//
// Validated with the guide's validate_palette.js on 2026-12-23: light on #FFFFFF passes every check, four slots lie below
// 3:1 against the surface, so every chart offers its values as a table;
// dark on #15171B and #0F1114 passes every check.
//
// The sequential ramp is the blue of the guide, validated as an ordinal
// ramp (--ordinal) on 2026-12-23, since a heatmap shows its counts in
// these five steps: light on #FFFFFF and dark on #15171B and #0F1114
// pass every check, with the step nearest the surface at 2.06:1 light
// and 2.56:1 dark, above the 2:1 the guide asks of it.

/**
 * The chart colours of the light theme.
 */
export const chartColorsLight: ChartColorValues = {
  series1: blue[500],
  series2: orange[500],
  series3: teal[500],
  series4: amber[400],
  series5: pink[300],
  series6: leaf[600],
  series7: brandRamps.violet[500],
  series8: red[500],
  other: neutral[400],
  muted: neutral[300],
  passed: green[700],
  failed: red[700],
  level1: blue[300],
  level2: blue[400],
  level3: blue[600],
  level4: blue[700],
  level5: blue[900],
};

/**
 * The chart colours of the dark theme: the same hues, stepped for the
 * dark surface.
 */
export const chartColorsDark: ChartColorValues = {
  series1: blue[400],
  series2: orange[600],
  series3: teal[600],
  series4: amber[500],
  series5: pink[500],
  series6: leaf[500],
  series7: brandRamps.violet[400],
  series8: red[400],
  other: neutral[500],
  muted: neutral[700],
  passed: green[400],
  failed: red[400],
  level1: blue[700],
  level2: blue[600],
  level3: blue[400],
  level4: blue[300],
  level5: blue[100],
};
