/**
 * The colour of a series by its place: series1 to series8 are the
 * categorical slots in their fixed order, other sums up the rest, muted
 * sets a series back, and passed and failed show the result of a check.
 * level1 to level5 are the steps of the sequential ramp, from the least
 * to the most, such as the counts of a heatmap.
 */
export type PlotColorRole =
  | "series1"
  | "series2"
  | "series3"
  | "series4"
  | "series5"
  | "series6"
  | "series7"
  | "series8"
  | "other"
  | "muted"
  | "passed"
  | "failed"
  | "level1"
  | "level2"
  | "level3"
  | "level4"
  | "level5";
