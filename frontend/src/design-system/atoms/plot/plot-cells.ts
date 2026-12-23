import type { PlotFormat } from "./plot-format.ts";
import type { PlotColorRole } from "./roles/plot-color-role.ts";

/**
 * A step of the colour ramp of a heatmap: the counts from and to,
 * both included, whose cells show its colour.
 */
export type PlotLevel = {
  readonly color: PlotColorRole;
  readonly from: number;
  readonly to: number;
};

const LEVEL_COLORS: readonly PlotColorRole[] = [
  "level1",
  "level2",
  "level3",
  "level4",
  "level5",
];

/**
 * The steps of the colour ramp for the counts of a heatmap, from the
 * least to the most. Counts often span orders of magnitude, so the steps
 * grow geometrically up to the highest count: with 1,000 at most, they
 * hold 1–4, 5–16, 17–63, 64–251, and 252–1,000. With fewer distinct
 * counts than steps, each count gets its own step, and the darkest steps
 * are used, so the highest count always shows the strongest colour. A
 * count of zero has no step: its cell stays empty.
 */
export function plotLevels(
  counts: readonly (readonly number[])[],
): readonly PlotLevel[] {
  const max = Math.max(0, ...counts.flat());
  const steps = LEVEL_COLORS.length;
  const uppers: number[] = [];
  for (let step = 1; step <= steps; step += 1) {
    const previous = uppers.at(-1) ?? 0;
    const upper = step === steps ? max : Math.round(max ** (step / steps));
    if (upper > previous && upper <= max) {
      uppers.push(upper);
    }
  }
  const first = steps - uppers.length;
  return uppers.map((upper, index) => ({
    color: LEVEL_COLORS[first + index] ?? "level5",
    from: (uppers[index - 1] ?? 0) + 1,
    to: upper,
  }));
}

/**
 * The step of the ramp a count falls in, or null for zero.
 */
export function levelOf(
  count: number,
  levels: readonly PlotLevel[],
): PlotLevel | null {
  return count <= 0
    ? null
    : (levels.find((level) => count <= level.to) ?? levels.at(-1) ?? null);
}

/**
 * The range of values a bucket of a heatmap holds, such as "100 ms –
 * 200 ms": bounds are the upper bounds of all buckets but the last,
 * ascending; the first bucket starts at zero, and the last holds
 * everything above the highest bound.
 */
export function bucketLabel(
  bounds: readonly number[],
  index: number,
  format: PlotFormat,
): string {
  const lower = index === 0 ? 0 : bounds[index - 1];
  const upper = bounds[index];
  if (upper === undefined) {
    return `> ${format.value(lower ?? null)}`;
  }
  return `${format.value(lower ?? 0)} – ${format.value(upper)}`;
}
