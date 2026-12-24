import uPlot from "uplot";
import { levelOf, plotLevels } from "./plot-cells.ts";
import type { PlotFormat } from "./plot-format.ts";
import type { PlotColorRole } from "./roles/plot-color-role.ts";
import type { PlotKindRole } from "./roles/plot-kind-role.ts";
import type { PlotScaleRole } from "./roles/plot-scale-role.ts";
import type { PlotStateRole } from "./roles/plot-state-role.ts";

/**
 * The drawing of time series, heatmaps, and state timelines on a canvas,
 * the only place that uses uPlot (ADR 002). AtomPlot renders it; nothing
 * of uPlot leaves this file.
 */

/**
 * A series of a plot: one value per time, null where there is none,
 * which leaves a gap.
 */
export type PlotSeries = {
  readonly id: string;
  readonly label: string;
  readonly values: readonly (number | null)[];
  readonly color: PlotColorRole;
};

/**
 * A line across the plot at a value, such as a limit, named by its label.
 */
export type PlotThreshold = {
  readonly label: string;
  readonly value: number;
};

/**
 * A row of a state timeline: one state per time, null where there is no
 * state, such as an hour without data.
 */
export type PlotStateRow = {
  readonly id: string;
  readonly label: string;
  readonly states: readonly (PlotStateRole | null)[];
};

/**
 * What every plot shares: times are Unix seconds, ascending, shown in
 * timeZone, and format writes its values and times.
 */
type PlotBase = {
  readonly times: readonly number[];
  readonly timeZone: string;
  readonly format: PlotFormat;
};

/**
 * Time series as lines or stacked areas: every series has one value per
 * time. A highlighted series is drawn in its colour and on top, all
 * others muted.
 */
export type SeriesPlotSpec = PlotBase & {
  readonly kind: PlotKindRole;
  readonly series: readonly PlotSeries[];
  readonly scale: PlotScaleRole;
  readonly threshold?: PlotThreshold;
  readonly highlightedId?: string;
};

/**
 * A heatmap: a column of cells per time, each as wide as the distance of
 * the times, and a row per bucket of values from the bottom. bounds are
 * the upper bounds of all buckets but the last, ascending, so there is
 * one bucket more than bounds; counts hold one count per bucket for
 * every time. A cell takes the colour of the step of the ramp its count
 * falls in; a cell with zero stays empty.
 */
export type CellPlotSpec = PlotBase & {
  readonly kind: "cells";
  readonly bounds: readonly number[];
  readonly counts: readonly (readonly number[])[];
};

/**
 * A state timeline: a row per thing, from the top, with a bar where it
 * has a state; neighbouring times with the same state form one bar. A
 * failed state is hatched as well as coloured, so it does not rest on
 * colour alone; times without a state show only the row's track.
 */
export type StatePlotSpec = PlotBase & {
  readonly kind: "states";
  readonly rows: readonly PlotStateRow[];
};

/**
 * Everything a plot draws, by its kind.
 */
export type PlotSpec = SeriesPlotSpec | CellPlotSpec | StatePlotSpec;

/**
 * The values a plot reads from the tokens when it draws, so it follows
 * the theme: the colour of each role, of the axis text, the grid, the
 * surface, the font of the axes, and the width of the value axis, both in
 * CSS pixels.
 */
export type PlotStyle = {
  readonly colors: Readonly<Record<PlotColorRole, string>>;
  readonly text: string;
  readonly grid: string;
  readonly surface: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly axisWidth: number;
};

/**
 * A rectangle in CSS pixels relative to the element of the plot.
 */
export type PlotRect = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

/**
 * Where the pointer or the keyboard rests: the index of the time, the
 * position in CSS pixels relative to the element of the plot, and, on a
 * heatmap or a state timeline, the row there: the bucket from the bottom
 * or the row from the top. mark is the cell of a heatmap under the
 * cursor, so it can be outlined.
 */
export type PlotCursor = {
  readonly index: number;
  readonly row: number | null;
  readonly left: number;
  readonly top: number;
  readonly mark: PlotRect | null;
};

/**
 * A plot drawn into an element. setSize follows the element's size;
 * moveCursor puts the cursor on a time, such as by arrow keys, and on a
 * heatmap or state timeline also on a row; hideCursor removes it.
 */
export type Plot = {
  readonly setSize: (width: number, height: number) => void;
  readonly moveCursor: (index: number, row?: number) => void;
  readonly hideCursor: () => void;
  readonly redraw: () => void;
  readonly destroy: () => void;
};

/**
 * What a plot reports and reads while it lives. style is read at every
 * drawing, so a changed theme shows on the next redraw. onCursor
 * receives the cursor, or null when it leaves; the cursor of plots with
 * the same syncKey moves together, whatever their kind, by time.
 */
export type PlotCallbacks = {
  readonly style: () => PlotStyle;
  readonly onCursor: (cursor: PlotCursor | null) => void;
  readonly syncKey?: string;
};

// Mark specifications of the data visualisation guide, in CSS pixels: a
// 2 px line, a 2 px gap in the surface colour between stacked areas, an
// 8 px point with a 2 px ring, and a dashed reference line.
const LINE_WIDTH = 2;
const MUTED_LINE_WIDTH = 1;
const GAP_WIDTH = 2;
const POINT_SIZE = 8;
const POINT_RING = 2;
const THRESHOLD_WIDTH = 1.5;
const THRESHOLD_DASH = [6, 4];
const LABEL_GAP = 4;
const AXIS_GAP = 8;
const X_TICK_SPACE = 64;
const Y_TICK_SPACE = 32;
const LOG_TICK_SPACE = 24;
// Room above the highest value, so a line does not run along the top.
const HEADROOM = 1.05;
// Cells and bars: a gap of the surface between neighbours, narrower for
// narrow cells, none for cells too narrow to spare it; bars at most
// 24 px thick; the hatching of a failed state at 45 degrees.
const CELL_GAP = 2;
const NARROW_CELL = 8;
const THIN_CELL = 4;
const BAR_HEIGHT = 24;
const HATCH_SPACE = 6;
const HATCH_WIDTH = 2;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86_400;
// The distances of the ticks of the time axis: whole hours, whole days,
// and weeks, so a tick never falls on a half hour, however the axis is
// padded around the first and last time.
const TIME_INCREMENTS = [
  ...[1, 2, 3, 4, 6, 12].map((hours) => hours * SECONDS_PER_HOUR),
  ...[1, 2, 3, 7, 14, 28].map((days) => days * SECONDS_PER_DAY),
];

/**
 * The parts of the options of uPlot that differ by the kind of plot: its
 * scales, its value axis, its series and their values, and what it draws
 * under and over the series itself.
 */
type KindOptions = {
  readonly scales: uPlot.Scales;
  readonly valueAxis: uPlot.Axis;
  readonly series: uPlot.Series[];
  readonly bands: uPlot.Band[];
  readonly data: (number | null)[][];
  readonly points: uPlot.Cursor.Points;
  readonly drawUnder: (plot: uPlot) => void;
  readonly drawOver: (plot: uPlot) => void;
};

/**
 * Draws the plot into the element, sized width by height CSS pixels.
 */
export function createPlot(
  element: HTMLElement,
  spec: PlotSpec,
  size: { width: number; height: number },
  callbacks: PlotCallbacks,
): Plot {
  const font = cssFont(callbacks.style(), 1);
  const axisStroke = (): string => callbacks.style().text;
  const gridStroke = (): string => callbacks.style().grid;
  const kind =
    spec.kind === "cells"
      ? cellOptions(spec, callbacks)
      : spec.kind === "states"
        ? stateOptions(spec, callbacks)
        : seriesOptions(spec, callbacks);

  const options: uPlot.Options = {
    width: size.width,
    height: size.height,
    // Room on the right for half the last label of the time axis.
    padding: [AXIS_GAP, AXIS_GAP * 3, 0, 0],
    legend: { show: false },
    tzDate: (seconds) => uPlot.tzDate(new Date(seconds * 1000), spec.timeZone),
    cursor: {
      y: false,
      drag: { x: false, y: false, setScale: false },
      focus: { prox: -1 },
      points: kind.points,
      ...(callbacks.syncKey === undefined
        ? {}
        : { sync: { key: callbacks.syncKey, setSeries: false } }),
    },
    scales: kind.scales,
    axes: [
      {
        font,
        stroke: axisStroke,
        space: X_TICK_SPACE,
        incrs: TIME_INCREMENTS,
        gap: AXIS_GAP,
        grid: { show: false },
        ticks: { show: false },
        border: { show: true, stroke: gridStroke, width: 1 },
        values: (_plot, splits, _axis, _space, increment) =>
          splits.map((seconds) => spec.format.timeTick(seconds, increment)),
      },
      {
        font,
        stroke: axisStroke,
        gap: AXIS_GAP,
        ticks: { show: false },
        size: () => callbacks.style().axisWidth,
        ...kind.valueAxis,
        // Every label fits the axis, cut with an ellipsis where it would
        // not, such as a long name of a row.
        values: (plot, splits, axis, space, increment) =>
          fitLabels(
            plot,
            valueLabels(kind.valueAxis, plot, splits, axis, space, increment),
            callbacks.style(),
          ),
      },
    ],
    series: [{}, ...kind.series],
    bands: kind.bands,
    hooks: {
      drawAxes: [kind.drawUnder],
      draw: [
        (plot) => {
          kind.drawOver(plot);
          // A drawing that moved the plot, such as with axes measured
          // again once the fonts loaded, moves the shown cursor along.
          if (
            shown !== null &&
            (plot.over.offsetLeft !== shown.overLeft ||
              plot.over.clientWidth !== shown.overWidth)
          ) {
            moveCursor(plot, shown.index, shown.row ?? undefined);
          }
        },
      ],
      setCursor: [
        (plot) => {
          const index = plot.cursor.idx;
          const left = plot.cursor.left;
          const top = plot.cursor.top;
          if (
            index === null ||
            index === undefined ||
            left === undefined ||
            top === undefined ||
            left < 0
          ) {
            shown = null;
            callbacks.onCursor(null);
            return;
          }
          const over = plot.over;
          const row = rowAt(plot, spec, top);
          shown = {
            index,
            row,
            overLeft: over.offsetLeft,
            overWidth: over.clientWidth,
          };
          callbacks.onCursor({
            index,
            row,
            left: over.offsetLeft + left,
            top: over.offsetTop + top,
            mark: markAt(plot, spec, index, row),
          });
        },
      ],
    },
  };

  // The cursor last shown, with the place of the drawing area then.
  let shown: {
    index: number;
    row: number | null;
    overLeft: number;
    overWidth: number;
  } | null = null;
  const moveCursor = (plot: uPlot, index: number, row?: number): void => {
    const time = spec.times[index];
    if (time !== undefined) {
      const center = row === undefined ? null : rowCenter(spec, row);
      setCursorOf(plot)(
        {
          left: plot.valToPos(time, "x"),
          top:
            center === null
              ? plot.over.clientHeight / 2
              : plot.valToPos(center, "y"),
        },
        true,
        true,
      );
    }
  };

  const plot = new uPlot(
    options,
    [spec.times as number[], ...kind.data] as uPlot.AlignedData,
    element,
  );
  const setCursor = setCursorOf(plot);

  return {
    setSize: (width, height) => plot.setSize({ width, height }),
    moveCursor: (index, row) => moveCursor(plot, index, row),
    hideCursor: () => setCursor({ left: -10, top: -10 }, true, true),
    redraw: () => plot.redraw(false, true),
    destroy: () => plot.destroy(),
  };
}

/**
 * The setCursor of a plot with all its parameters: a cursor set by the
 * keyboard moves the cursor of the plots with the same sync key too, as
 * the pointer does, when publish is true. uPlot's own types leave out
 * that third parameter.
 */
function setCursorOf(
  plot: uPlot,
): (
  position: { left: number; top: number },
  fireHook: boolean,
  publish: boolean,
) => void {
  return plot.setCursor;
}

/**
 * Lines or stacked areas, on a linear or logarithmic value axis, with a
 * threshold under the series and its label over them.
 */
function seriesOptions(
  spec: SeriesPlotSpec,
  callbacks: PlotCallbacks,
): KindOptions {
  const ordered = drawingOrder(spec);
  const color = (series: PlotSeries): string => {
    const style = callbacks.style();
    return spec.highlightedId === undefined || spec.highlightedId === series.id
      ? style.colors[series.color]
      : style.colors.muted;
  };
  const isMuted = (series: PlotSeries): boolean =>
    spec.highlightedId !== undefined && spec.highlightedId !== series.id;
  const stacked = spec.kind === "stacked-area";
  return {
    scales: {
      x: { time: true, range: () => timeRange(spec.times) },
      y:
        spec.scale === "log"
          ? {
              distr: 3,
              range: (_plot, min, max) =>
                logRange(min, max, spec.threshold?.value),
            }
          : {
              range: (_plot, _min, max) =>
                linearRange(max, spec.threshold?.value),
            },
    },
    valueAxis: {
      space: Y_TICK_SPACE,
      grid: { stroke: () => callbacks.style().grid, width: 1 },
      // uPlot labels only some ticks of a logarithmic axis; these ticks
      // are chosen to be labelled, every one of them.
      ...(spec.scale === "log"
        ? {
            splits: (plot: uPlot) => logSplits(plot),
            filter: (_plot: uPlot, splits: number[]) => splits,
          }
        : {}),
      values: (_plot, splits) =>
        splits.map((value) => (value === null ? "" : spec.format.tick(value))),
    },
    series: ordered.map(
      (series): uPlot.Series => ({
        label: series.label,
        stroke: () => (stacked ? callbacks.style().surface : color(series)),
        fill: stacked ? () => color(series) : undefined,
        width: stacked
          ? GAP_WIDTH
          : isMuted(series)
            ? MUTED_LINE_WIDTH
            : LINE_WIDTH,
        spanGaps: false,
        points: { show: false },
      }),
    ),
    bands: stacked
      ? ordered.slice(1).map((_, index) => ({
          series: [index + 2, index + 1] as [number, number],
        }))
      : [],
    data: drawnValues(spec, ordered),
    points: {
      show: !stacked,
      size: POINT_SIZE + 2 * POINT_RING,
      width: POINT_RING,
      stroke: () => callbacks.style().surface,
      fill: (_plot, index) => {
        const series = ordered[index - 1];
        return series === undefined ? "" : color(series);
      },
    },
    drawUnder: (plot) => {
      if (spec.threshold !== undefined) {
        drawThreshold(plot, spec.threshold, callbacks.style());
      }
    },
    drawOver: (plot) => {
      if (spec.threshold !== undefined) {
        drawThresholdLabel(plot, spec, callbacks.style());
      }
    },
  };
}

/**
 * A heatmap: the buckets on the value axis, labelled at their bounds,
 * and the cells drawn over the empty drawing area.
 */
function cellOptions(
  spec: CellPlotSpec,
  callbacks: PlotCallbacks,
): KindOptions {
  const buckets = spec.bounds.length + 1;
  const levels = plotLevels(spec.counts);
  return {
    scales: {
      x: { time: true, range: () => timeRange(spec.times) },
      y: { range: () => [0, buckets] },
    },
    valueAxis: {
      grid: { show: false },
      splits: (plot: uPlot) => crowdedSplits(plot, spec.bounds.length),
      filter: (_plot: uPlot, splits: number[]) => splits,
      values: (_plot, splits) =>
        splits.map((split) => {
          const bound = spec.bounds[split - 1];
          return bound === undefined ? "" : spec.format.tick(bound);
        }),
    },
    // One series without a drawing, so the cursor finds the times.
    series: [{ paths: () => null, points: { show: false } }],
    bands: [],
    data: [spec.times.map(() => null)],
    points: { show: false },
    drawUnder: () => undefined,
    drawOver: (plot) => {
      const style = callbacks.style();
      const ratio = uPlot.pxRatio;
      const context = plot.ctx;
      context.save();
      spec.times.forEach((_, index) => {
        const [x0, x1] = columnEdges(plot, spec.times, index);
        const gap = cellGap(x1 - x0) * ratio;
        spec.counts[index]?.forEach((count, bucket) => {
          const level = levelOf(count, levels);
          if (level === null) {
            return;
          }
          const y0 = plot.valToPos(bucket + 1, "y", true);
          const y1 = plot.valToPos(bucket, "y", true);
          context.fillStyle = style.colors[level.color];
          context.fillRect(
            x0 + gap / 2,
            y0 + (CELL_GAP * ratio) / 2,
            Math.max(x1 - x0 - gap, ratio / 2),
            y1 - y0 - CELL_GAP * ratio,
          );
        });
      });
      context.restore();
    },
  };
}

/**
 * A state timeline: the names of the rows on the value axis, a track
 * through every row, and the bars of its states over it.
 */
function stateOptions(
  spec: StatePlotSpec,
  callbacks: PlotCallbacks,
): KindOptions {
  const rows = spec.rows.length;
  return {
    scales: {
      x: { time: true, range: () => timeRange(spec.times) },
      y: { range: () => [0, Math.max(rows, 1)] },
    },
    valueAxis: {
      grid: { show: false },
      splits: () => spec.rows.map((_, row) => rows - row - 0.5),
      filter: (_plot: uPlot, splits: number[]) => splits,
      values: (_plot, splits) =>
        splits.map(
          (split) => spec.rows[Math.round(rows - split - 0.5)]?.label ?? "",
        ),
    },
    series: [{ paths: () => null, points: { show: false } }],
    bands: [],
    data: [spec.times.map(() => null)],
    points: { show: false },
    drawUnder: () => undefined,
    drawOver: (plot) => {
      const style = callbacks.style();
      const ratio = uPlot.pxRatio;
      const context = plot.ctx;
      const { left, width } = plot.bbox;
      context.save();
      spec.rows.forEach((row, rowIndex) => {
        const top = plot.valToPos(rows - rowIndex, "y", true);
        const bottom = plot.valToPos(rows - rowIndex - 1, "y", true);
        const center = (top + bottom) / 2;
        const height = Math.min(
          bottom - top - 2 * CELL_GAP * ratio,
          BAR_HEIGHT * ratio,
        );
        // The track: a hairline through the row in the muted colour,
        // which shows where it has no state.
        context.fillStyle = style.colors.muted;
        context.fillRect(left, Math.round(center) - ratio / 2, width, ratio);
        for (const run of runsOf(row.states)) {
          const [x0] = columnEdges(plot, spec.times, run.from);
          const [, x1] = columnEdges(plot, spec.times, run.to);
          const gap = CELL_GAP * ratio;
          const bar = {
            left: x0 + gap / 2,
            top: center - height / 2,
            width: Math.max(x1 - x0 - gap, ratio),
            height,
          };
          context.fillStyle = style.colors[run.state];
          context.fillRect(bar.left, bar.top, bar.width, bar.height);
          if (run.state === "failed") {
            drawHatching(context, bar, style.surface, ratio);
          }
        }
      });
      context.restore();
    },
  };
}

/**
 * The neighbouring times with the same state, by their first and last
 * index.
 */
function runsOf(
  states: readonly (PlotStateRole | null)[],
): { from: number; to: number; state: PlotStateRole }[] {
  const runs: { from: number; to: number; state: PlotStateRole }[] = [];
  states.forEach((state, index) => {
    const last = runs.at(-1);
    if (state === null) {
      return;
    }
    if (last !== undefined && last.state === state && last.to === index - 1) {
      last.to = index;
    } else {
      runs.push({ from: index, to: index, state });
    }
  });
  return runs;
}

/**
 * Lines at 45 degrees in the colour of the surface across a bar.
 */
function drawHatching(
  context: CanvasRenderingContext2D,
  bar: PlotRect,
  color: string,
  ratio: number,
): void {
  const space = HATCH_SPACE * ratio;
  context.save();
  context.beginPath();
  context.rect(bar.left, bar.top, bar.width, bar.height);
  context.clip();
  context.strokeStyle = color;
  context.lineWidth = HATCH_WIDTH * ratio;
  context.beginPath();
  for (let x = bar.left - bar.height; x < bar.left + bar.width; x += space) {
    context.moveTo(x, bar.top + bar.height);
    context.lineTo(x + bar.height, bar.top);
  }
  context.stroke();
  context.restore();
}

/**
 * The distance of the times in seconds: the step of the first two, or
 * an hour for a single time.
 */
function timeStep(times: readonly number[]): number {
  const [first, second] = times;
  return first !== undefined && second !== undefined && second > first
    ? second - first
    : SECONDS_PER_HOUR;
}

/**
 * The time axis of every plot: half a step before the first time to half
 * a step after the last, so each time lies in the middle of its column of
 * a heatmap or state timeline, as the cursor finds the nearest time, and
 * plots of any kind and the same width put the same time at the same
 * place.
 */
function timeRange(times: readonly number[]): uPlot.Range.MinMax {
  const step = timeStep(times);
  const first = times[0] ?? 0;
  const last = times.at(-1) ?? first;
  return [first - step / 2, last + step / 2];
}

/**
 * The left and right edge of the column of a time, in canvas pixels.
 */
function columnEdges(
  plot: uPlot,
  times: readonly number[],
  index: number,
): [number, number] {
  const step = timeStep(times);
  const time = times[index] ?? 0;
  return [
    plot.valToPos(time - step / 2, "x", true),
    plot.valToPos(time + step / 2, "x", true),
  ];
}

/**
 * The gap between cells as wide as width canvas pixels, in CSS pixels.
 */
function cellGap(width: number): number {
  const css = width / uPlot.pxRatio;
  return css >= NARROW_CELL ? CELL_GAP : css >= THIN_CELL ? 1 : 0;
}

/**
 * The ticks 1 to count, or every second of them when all would crowd the
 * axis.
 */
function crowdedSplits(plot: uPlot, count: number): number[] {
  const all = Array.from({ length: count }, (_, index) => index + 1);
  // The plot's own height, as its drawing area is not laid out yet
  // while the ticks are chosen; the time axis takes about two ticks.
  const room = Math.max(2, Math.floor(plot.height / LOG_TICK_SPACE) - 2);
  return all.length <= room ? all : all.filter((split) => split % 2 === 1);
}

/**
 * The row at a height in CSS pixels in the drawing area: the bucket from
 * the bottom of a heatmap, the row from the top of a state timeline, and
 * null for time series.
 */
function rowAt(plot: uPlot, spec: PlotSpec, top: number): number | null {
  if (spec.kind !== "cells" && spec.kind !== "states") {
    return null;
  }
  const rows =
    spec.kind === "cells" ? spec.bounds.length + 1 : spec.rows.length;
  const value = Math.floor(plot.posToVal(top, "y"));
  const row = spec.kind === "cells" ? value : rows - 1 - value;
  return Math.min(rows - 1, Math.max(0, row));
}

/**
 * The value at the middle of a row, for the cursor to rest on it, or
 * null for time series.
 */
function rowCenter(spec: PlotSpec, row: number): number | null {
  switch (spec.kind) {
    case "cells":
      return row + 0.5;
    case "states":
      return spec.rows.length - row - 0.5;
    default:
      return null;
  }
}

/**
 * The cell of a heatmap at a time and bucket, in CSS pixels relative to
 * the element of the plot; null for other plots.
 */
function markAt(
  plot: uPlot,
  spec: PlotSpec,
  index: number,
  row: number | null,
): PlotRect | null {
  if (spec.kind !== "cells" || row === null) {
    return null;
  }
  const step = timeStep(spec.times);
  const time = spec.times[index] ?? 0;
  const left = plot.valToPos(time - step / 2, "x");
  const right = plot.valToPos(time + step / 2, "x");
  const top = plot.valToPos(row + 1, "y");
  const bottom = plot.valToPos(row, "y");
  return {
    left: plot.over.offsetLeft + left,
    top: plot.over.offsetTop + top,
    width: right - left,
    height: bottom - top,
  };
}

/**
 * The series in the order they are drawn: a highlighted series last, so
 * it lies on top of the others. Stacked areas keep their order, which is
 * the order of the stack from the bottom.
 */
function drawingOrder(spec: SeriesPlotSpec): readonly PlotSeries[] {
  if (spec.kind === "stacked-area" || spec.highlightedId === undefined) {
    return spec.series;
  }
  return [
    ...spec.series.filter((series) => series.id !== spec.highlightedId),
    ...spec.series.filter((series) => series.id === spec.highlightedId),
  ];
}

/**
 * The values uPlot draws: stacked areas as the sum of each series and
 * those below it, where a missing value counts as zero; on a logarithmic
 * scale, values of zero or below have no place and leave a gap.
 */
function drawnValues(
  spec: SeriesPlotSpec,
  ordered: readonly PlotSeries[],
): (number | null)[][] {
  if (spec.kind === "stacked-area") {
    const sums = spec.times.map(() => 0);
    return ordered.map((series) =>
      sums.map((sum, index) => {
        const next = sum + (series.values[index] ?? 0);
        sums[index] = next;
        return next;
      }),
    );
  }
  return ordered.map((series) =>
    series.values.map((value) =>
      value === null || (spec.scale === "log" && value <= 0) ? null : value,
    ),
  );
}

/**
 * From zero to a round value above the highest value and the threshold.
 */
function linearRange(
  max: number | null,
  threshold: number | undefined,
): uPlot.Range.MinMax {
  const highest = Math.max(max ?? 0, threshold ?? 0) * HEADROOM;
  return [0, highest > 0 ? niceCeiling(highest) : 1];
}

function niceCeiling(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(
    (factor) => factor * magnitude >= value,
  );
  return (step ?? 10) * magnitude;
}

/**
 * From the step of 1, 2, or 5 at or below the lowest value to the step
 * at or above the highest value, both including the threshold.
 */
function logRange(
  min: number | null,
  max: number | null,
  threshold: number | undefined,
): uPlot.Range.MinMax {
  const values = [min, max, threshold ?? null].filter(
    (value): value is number => value !== null && value > 0,
  );
  if (values.length === 0) {
    return [1, 10];
  }
  const low = Math.min(...values);
  const high = Math.max(...values);
  const lower =
    steps(low / 10, low)
      .filter((step) => step <= low)
      .at(-1) ?? low;
  const upper = steps(high, high * 10).find((step) => step >= high) ?? high;
  return [lower, upper > lower ? upper : lower * 10];
}

/**
 * The steps 1, 2, and 5 times a power of ten from below to above the
 * bounds.
 */
function steps(from: number, to: number): number[] {
  const result: number[] = [];
  for (
    let exponent = Math.floor(Math.log10(from));
    exponent <= Math.ceil(Math.log10(to));
    exponent += 1
  ) {
    for (const factor of [1, 2, 5]) {
      result.push(factor * 10 ** exponent);
    }
  }
  return result;
}

/**
 * The ticks of a logarithmic axis: 1, 2, and 5 times each power of ten,
 * or only the powers when those would crowd the axis.
 */
function logSplits(plot: uPlot): number[] {
  const { min, max } = plot.scales.y;
  if (min === undefined || max === undefined) {
    return [];
  }
  const all = steps(min, max).filter((step) => step >= min && step <= max);
  // The plot's own height, as its drawing area is not laid out yet
  // while the ticks are chosen; the time axis takes about two ticks.
  const room = Math.max(2, Math.floor(plot.height / LOG_TICK_SPACE) - 2);
  return all.length <= room
    ? all
    : all.filter((step) => Number.isInteger(Math.log10(step)));
}

/**
 * The labels of the value axis as its kind writes them.
 */
function valueLabels(
  axis: uPlot.Axis,
  plot: uPlot,
  splits: number[],
  index: number,
  space: number,
  increment: number,
): string[] {
  const values = axis.values;
  if (typeof values !== "function") {
    return splits.map(String);
  }
  return values(plot, splits, index, space, increment).map((value) =>
    value === null ? "" : String(value),
  );
}

/**
 * The labels cut with an ellipsis where they are wider than the value
 * axis, less its gaps.
 */
function fitLabels(
  plot: uPlot,
  labels: readonly string[],
  style: PlotStyle,
): string[] {
  const room = (style.axisWidth - AXIS_GAP * 2) * uPlot.pxRatio;
  const context = plot.ctx;
  context.save();
  context.font = cssFont(style, uPlot.pxRatio);
  const fits = (text: string): boolean =>
    context.measureText(text).width <= room;
  const fitted = labels.map((label) => {
    if (fits(label)) {
      return label;
    }
    let length = label.length;
    while (length > 0 && !fits(`${label.slice(0, length).trimEnd()}…`)) {
      length -= 1;
    }
    return `${label.slice(0, length).trimEnd()}…`;
  });
  context.restore();
  return fitted;
}

/**
 * The threshold: a dashed line in the colour of the axis text across the
 * plot, under the series.
 */
function drawThreshold(
  plot: uPlot,
  threshold: PlotThreshold,
  style: PlotStyle,
): void {
  const y = thresholdPosition(plot, threshold);
  if (y === null) {
    return;
  }
  const { left, width } = plot.bbox;
  const ratio = uPlot.pxRatio;
  const context = plot.ctx;
  context.save();
  context.strokeStyle = style.text;
  context.lineWidth = THRESHOLD_WIDTH * ratio;
  context.setLineDash(THRESHOLD_DASH.map((length) => length * ratio));
  context.beginPath();
  context.moveTo(left, y);
  context.lineTo(left + width, y);
  context.stroke();
  context.restore();
}

/**
 * The label and value at the end of the threshold, over the series, on
 * the colour of the surface, so lines that cross it do not hide it.
 */
function drawThresholdLabel(
  plot: uPlot,
  spec: SeriesPlotSpec,
  style: PlotStyle,
): void {
  const threshold = spec.threshold;
  const y = threshold === undefined ? null : thresholdPosition(plot, threshold);
  if (threshold === undefined || y === null) {
    return;
  }
  const { left, width } = plot.bbox;
  const ratio = uPlot.pxRatio;
  const context = plot.ctx;
  const text = `${threshold.label} ${spec.format.value(threshold.value)}`;
  context.save();
  context.font = cssFont(style, ratio);
  context.textAlign = "right";
  context.textBaseline = "bottom";
  const textWidth = context.measureText(text).width;
  const right = left + width;
  const bottom = y - LABEL_GAP * ratio;
  context.fillStyle = style.surface;
  context.fillRect(
    right - textWidth - LABEL_GAP * ratio,
    bottom - style.fontSize * ratio - LABEL_GAP * ratio,
    textWidth + 2 * LABEL_GAP * ratio,
    style.fontSize * ratio + LABEL_GAP * ratio,
  );
  context.fillStyle = style.text;
  context.fillText(text, right, bottom);
  context.restore();
}

/**
 * The height of the threshold in canvas pixels, or null when it lies
 * outside the plot.
 */
function thresholdPosition(
  plot: uPlot,
  threshold: PlotThreshold,
): number | null {
  const { top, height } = plot.bbox;
  const y = Math.round(plot.valToPos(threshold.value, "y", true));
  return y < top || y > top + height ? null : y;
}

/**
 * The font of the axes as CSS, scaled by the ratio of device pixels.
 */
function cssFont(style: PlotStyle, ratio: number): string {
  return `${style.fontSize * ratio}px ${style.fontFamily}`;
}
