/**
 * The judgement of the figure of a stat tile: passed, such as within its
 * budget, failed, such as above it, or none where there is nothing to
 * judge, such as too few requests.
 */
export type StatTileStatusRole = "passed" | "failed" | "none";
