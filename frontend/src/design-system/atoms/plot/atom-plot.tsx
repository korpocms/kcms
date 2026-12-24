import {
  type KeyboardEvent,
  type ReactElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { vars } from "../../tokens/contract.css.ts";
import {
  colorTokens,
  keyDashed,
  keys,
  mark as markStyle,
  plot as plotStyle,
  readout,
  readoutAfter,
  readoutBefore,
  readoutLabel,
  readoutRow,
  readoutRows,
  readoutTime,
  readoutValue,
  rowCount,
  rowsPlot,
} from "./atom-plot.css.ts";
import {
  createPlot,
  type Plot,
  type PlotCursor,
  type PlotRect,
  type PlotSeries,
  type PlotSpec,
  type PlotStateRow,
  type PlotStyle,
  type PlotThreshold,
} from "./plot.ts";
import { bucketLabel, levelOf, plotLevels } from "./plot-cells.ts";
import { type PlotFormat, usePlotFormat } from "./plot-format.ts";
import type { PlotColorRole } from "./roles/plot-color-role.ts";
import type { PlotKindRole } from "./roles/plot-kind-role.ts";
import type { PlotScaleRole } from "./roles/plot-scale-role.ts";
import type { PlotStateRole } from "./roles/plot-state-role.ts";
import type { PlotUnitRole } from "./roles/plot-unit-role.ts";

/**
 * The words for the states of a state timeline in its readout: passed,
 * failed, and none for a time without a state.
 */
export type PlotStateLabels = {
  readonly passed: string;
  readonly failed: string;
  readonly none: string;
};

/**
 * The props of every kind of AtomPlot.
 */
type AtomPlotCommonProps = {
  label: string;
  times: readonly number[];
  timeZone: string;
  syncKey?: string;
  onHover?: (time: number | null) => void;
};

/**
 * The props of an AtomPlot of time series: series of values.
 */
export type AtomPlotSeriesProps = AtomPlotCommonProps & {
  kind: PlotKindRole;
  series: readonly PlotSeries[];
  unit: PlotUnitRole;
  scale: PlotScaleRole;
  threshold?: PlotThreshold;
  highlightedId?: string;
};

/**
 * The props of an AtomPlot of a heatmap: the upper bounds of its buckets
 * in unit, a count per bucket for every time, and the name of the counts
 * for the readout, countLabel.
 */
export type AtomPlotCellProps = AtomPlotCommonProps & {
  kind: "cells";
  bounds: readonly number[];
  counts: readonly (readonly number[])[];
  unit: PlotUnitRole;
  countLabel: string;
};

/**
 * The props of an AtomPlot of a state timeline: rows of states and the
 * words for them.
 */
export type AtomPlotStateProps = AtomPlotCommonProps & {
  kind: "states";
  rows: readonly PlotStateRow[];
  stateLabels: PlotStateLabels;
};

/**
 * The props of AtomPlot, by its kind.
 */
export type AtomPlotProps =
  | AtomPlotSeriesProps
  | AtomPlotCellProps
  | AtomPlotStateProps;

/**
 * Values over time drawn on a canvas, as wide as its container. times are
 * Unix seconds, ascending, shown in timeZone. By kind:
 *
 * - line and stacked-area draw time series as tall as the plot token:
 *   each series holds one value per time, and null leaves a gap. The
 *   value axis is linear from zero or logarithmic, and its ticks carry
 *   the unit. A threshold is a dashed line with its label and value. A
 *   highlighted series is drawn in its colour on top, all others muted.
 * - cells draws a heatmap as tall as the plot token: a column per time
 *   and a row per bucket of values, labelled at the bounds, each cell in
 *   the step of the sequential ramp its count falls in, empty at zero.
 * - states draws a state timeline that grows with its rows: a row per
 *   thing with bars where it passed or failed, failed also hatched, and
 *   only a track where it has no state.
 *
 * A vertical line follows the pointer, and a readout beside it lists the
 * time and the values there: every series, the cell under the pointer
 * with its bucket and count, or the state of every row. Plots with the
 * same syncKey move their lines together, of any kind. With the keyboard,
 * the plot takes the focus and the arrow keys, Home, and End step through
 * the times, and on a heatmap the up and down keys through the buckets;
 * Escape hides the readout. onHover receives the time at the cursor, or
 * null.
 *
 * The canvas is an image named by label for assistive technology; its
 * values must also be offered as text, such as a table.
 */
export function AtomPlot(props: AtomPlotProps): ReactElement {
  const element = useRef<HTMLDivElement>(null);
  const plot = useRef<Plot | null>(null);
  const cursorIndex = useRef<number | null>(null);
  const cursorRow = useRef<number | null>(null);
  const isActive = useRef(false);
  const onHover = useRef(props.onHover);
  const [cursor, setCursor] = useState<PlotCursor | null>(null);
  const format = usePlotFormat(
    props.kind === "states" ? "count" : props.unit,
    props.timeZone,
  );
  const countFormat = usePlotFormat("count", props.timeZone);
  const spec = useStableSpec(specOf(props, format));
  const rows =
    props.kind === "states" ? Math.max(props.rows.length, 1) : undefined;

  useLayoutEffect(() => {
    onHover.current = props.onHover;
  });

  // A plot in rows is as tall as its rows, which no token holds.
  useLayoutEffect(() => {
    const name = rowCount.replace(/^var\((--[^,)]+).*$/, "$1");
    if (rows === undefined) {
      element.current?.style.removeProperty(name);
    } else {
      element.current?.style.setProperty(name, String(rows));
    }
  }, [rows]);

  useEffect(() => {
    const container = element.current;
    if (container === null) {
      return;
    }
    const created = createPlot(
      container,
      spec,
      { width: container.clientWidth, height: container.clientHeight },
      {
        style: () => readStyle(container),
        syncKey: props.syncKey,
        onCursor: (next) => {
          cursorIndex.current = next?.index ?? null;
          cursorRow.current = next?.row ?? null;
          const time = next === null ? null : (spec.times[next.index] ?? null);
          onHover.current?.(time);
          const shown = isActive.current ? next : null;
          setCursor((previous) =>
            sameContent(previous, shown) ? previous : shown,
          );
        },
      },
    );
    plot.current = created;
    const resize = new ResizeObserver(() => {
      created.setSize(container.clientWidth, container.clientHeight);
    });
    resize.observe(container);
    // The theme may follow the operating system; the next drawing reads
    // the colours again.
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const redraw = (): void => created.redraw();
    scheme.addEventListener("change", redraw);
    // A canvas keeps the text it drew in a fallback font; draw again, and
    // measure the axes again, once the fonts have loaded.
    let isMounted = true;
    void document.fonts.ready.then(() => {
      if (isMounted) {
        redraw();
      }
    });
    document.fonts.addEventListener("loadingdone", redraw);
    return () => {
      isMounted = false;
      document.fonts.removeEventListener("loadingdone", redraw);
      scheme.removeEventListener("change", redraw);
      resize.disconnect();
      created.destroy();
      plot.current = null;
    };
  }, [spec, props.syncKey]);

  // A theme set by the root re-renders the plot; draw it again only when
  // its colours changed, since a drawing moves the cursor, which renders
  // the readout again.
  const drawnStyle = useRef("");
  useEffect(() => {
    const container = element.current;
    if (container === null) {
      return;
    }
    const current = JSON.stringify(readStyle(container));
    if (drawnStyle.current !== "" && drawnStyle.current !== current) {
      plot.current?.redraw();
    }
    drawnStyle.current = current;
  });

  const step = (event: KeyboardEvent<HTMLDivElement>): void => {
    const last = props.times.length - 1;
    const current = cursorIndex.current;
    if (event.key === "Escape") {
      plot.current?.hideCursor();
      return;
    }
    if (last < 0) {
      return;
    }
    const next = nextIndex(event.key, current, last);
    if (props.kind === "cells") {
      const row = nextRow(
        event.key,
        next ?? current ?? last,
        cursorRow.current,
        props.counts,
        props.bounds.length,
      );
      if (row === null) {
        return;
      }
      event.preventDefault();
      isActive.current = true;
      plot.current?.moveCursor(next ?? current ?? last, row);
      return;
    }
    if (next === null) {
      return;
    }
    event.preventDefault();
    isActive.current = true;
    plot.current?.moveCursor(next);
  };

  return (
    <div
      ref={element}
      className={rows === undefined ? plotStyle : `${plotStyle} ${rowsPlot}`}
      role="img"
      aria-label={props.label}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the plot takes the focus, so the keyboard can step its readout through the times.
      tabIndex={0}
      onPointerEnter={() => {
        isActive.current = true;
      }}
      onPointerLeave={() => {
        isActive.current = false;
        setCursor(null);
      }}
      onFocus={() => {
        isActive.current = true;
      }}
      onBlur={() => {
        isActive.current = false;
        plot.current?.hideCursor();
      }}
      onKeyDown={step}
    >
      {cursor?.mark != null && <PlotMark rect={cursor.mark} />}
      {cursor !== null && (
        <PlotReadout
          {...readoutOf(props, cursor, format, countFormat)}
          cursor={cursor}
          width={element.current?.clientWidth ?? 0}
        />
      )}
    </div>
  );
}

/**
 * What the plot draws, from its props.
 */
function specOf(props: AtomPlotProps, format: PlotFormat): PlotSpec {
  const base = {
    times: props.times,
    timeZone: props.timeZone,
    format,
  };
  switch (props.kind) {
    case "cells":
      return {
        ...base,
        kind: "cells",
        bounds: props.bounds,
        counts: props.counts,
      };
    case "states":
      return { ...base, kind: "states", rows: props.rows };
    default:
      return {
        ...base,
        kind: props.kind,
        series: props.series,
        scale: props.scale,
        threshold: props.threshold,
        highlightedId: props.highlightedId,
      };
  }
}

type ReadoutRow = {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly color: PlotColorRole;
};

type ReadoutContent = {
  readonly time: string;
  readonly detail?: string;
  readonly rows: readonly ReadoutRow[];
  readonly threshold?: { label: string; value: string };
};

/**
 * What the readout lists at the cursor: every series with its value, the
 * cell of a heatmap with its bucket and count, or every row of a state
 * timeline with its state.
 */
function readoutOf(
  props: AtomPlotProps,
  cursor: PlotCursor,
  format: PlotFormat,
  countFormat: PlotFormat,
): ReadoutContent {
  const time = format.time(props.times[cursor.index] ?? 0);
  switch (props.kind) {
    case "cells": {
      const bucket = cursor.row ?? 0;
      const count = props.counts[cursor.index]?.[bucket] ?? 0;
      const level = levelOf(count, plotLevels(props.counts));
      return {
        time,
        detail: bucketLabel(props.bounds, bucket, format),
        rows: [
          {
            id: "count",
            label: props.countLabel,
            value: countFormat.value(count),
            color: level?.color ?? "muted",
          },
        ],
      };
    }
    case "states":
      return {
        time,
        rows: props.rows.map((row) => {
          const state: PlotStateRole | null = row.states[cursor.index] ?? null;
          return {
            id: row.id,
            label: row.label,
            value:
              state === null
                ? props.stateLabels.none
                : props.stateLabels[state],
            color: state ?? "muted",
          };
        }),
      };
    default:
      return {
        time,
        rows: props.series.map((series) => ({
          id: series.id,
          label: series.label,
          value: format.value(series.values[cursor.index] ?? null),
          color:
            props.highlightedId === undefined ||
            props.highlightedId === series.id
              ? series.color
              : "muted",
        })),
        threshold:
          props.threshold === undefined
            ? undefined
            : {
                label: props.threshold.label,
                value: format.value(props.threshold.value),
              },
      };
  }
}

/**
 * The outline of the cell under the cursor. It repeats what the readout
 * says, so assistive technology skips it.
 */
function PlotMark(props: { rect: PlotRect }): ReactElement {
  const element = useRef<HTMLDivElement>(null);
  // The cell lies where the canvas drew it, by the pixel, which no token
  // holds: the outline follows it through its element's position.
  useLayoutEffect(() => {
    const markStyleOf = element.current?.style;
    if (markStyleOf === undefined) {
      return;
    }
    markStyleOf.left = `${props.rect.left}px`;
    markStyleOf.top = `${props.rect.top}px`;
    markStyleOf.width = `${props.rect.width}px`;
    markStyleOf.height = `${props.rect.height}px`;
  });
  return <div ref={element} className={markStyle} aria-hidden="true" />;
}

/**
 * The readout beside the cursor, on the side with more room. It repeats
 * what the canvas shows, so assistive technology skips it.
 */
function PlotReadout(
  props: ReadoutContent & {
    cursor: PlotCursor;
    width: number;
  },
): ReactElement {
  const isAfter = props.cursor.left < props.width / 2;
  const element = useRef<HTMLDivElement>(null);
  // The cursor moves by the pixel, which no token holds: the readout
  // follows it through its element's position, not a style attribute.
  useLayoutEffect(() => {
    const readoutStyle = element.current?.style;
    if (readoutStyle === undefined) {
      return;
    }
    readoutStyle.left = isAfter ? `${props.cursor.left}px` : "";
    readoutStyle.right = isAfter ? "" : `${props.width - props.cursor.left}px`;
  });
  return (
    <div
      ref={element}
      className={`${readout} ${isAfter ? readoutAfter : readoutBefore}`}
      aria-hidden="true"
    >
      <span className={readoutTime}>{props.time}</span>
      {props.detail !== undefined && (
        <span className={readoutTime}>{props.detail}</span>
      )}
      <ul className={readoutRows}>
        {props.rows.map((row) => (
          <li key={row.id} className={readoutRow}>
            <span className={keys[row.color]} />
            <span className={readoutValue}>{row.value}</span>
            <span className={readoutLabel}>{row.label}</span>
          </li>
        ))}
        {props.threshold !== undefined && (
          <li className={readoutRow}>
            <span className={keyDashed} />
            <span className={readoutValue}>{props.threshold.value}</span>
            <span className={readoutLabel}>{props.threshold.label}</span>
          </li>
        )}
      </ul>
    </div>
  );
}

/**
 * The bucket of a heatmap the key moves the cursor to: up and down step
 * through the buckets; any key that moves through the times keeps the
 * bucket, or, before there is one, takes the bucket with the most counts
 * at that time. null for a key that moves nothing.
 */
function nextRow(
  key: string,
  index: number,
  current: number | null,
  counts: readonly (readonly number[])[],
  bounds: number,
): number | null {
  const top = bounds;
  const busiest = (): number => {
    const column = counts[index] ?? [];
    const most = Math.max(0, ...column);
    return Math.max(0, column.indexOf(most));
  };
  switch (key) {
    case "ArrowUp":
      return current === null ? busiest() : Math.min(top, current + 1);
    case "ArrowDown":
      return current === null ? busiest() : Math.max(0, current - 1);
    case "ArrowLeft":
    case "ArrowRight":
    case "Home":
    case "End":
      return current ?? busiest();
    default:
      return null;
  }
}

/**
 * The index the key moves the cursor to, or null for a key that does not
 * move it.
 */
function nextIndex(
  key: string,
  current: number | null,
  last: number,
): number | null {
  switch (key) {
    case "ArrowRight":
      return current === null ? last : Math.min(last, current + 1);
    case "ArrowLeft":
      return current === null ? last : Math.max(0, current - 1);
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}

/**
 * The spec of the plot, the same object as long as its content stays the
 * same, so a parent that passes new arrays with the same values, such as
 * on every hover, does not draw the plot anew.
 */
function useStableSpec<T extends object>(spec: T): T {
  const stable = useRef(spec);
  if (!sameContent(stable.current, spec)) {
    stable.current = spec;
  }
  return stable.current;
}

function sameContent(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null
  ) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }
  const keysOfA = Object.keys(a);
  const keysOfB = Object.keys(b);
  return (
    keysOfA.length === keysOfB.length &&
    keysOfA.every((key) =>
      sameContent(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      ),
    )
  );
}

/**
 * The values of the tokens the plot draws with, as computed for its
 * element, so they follow the theme around it. Points and the gaps of
 * stacked areas take the colour of the first background behind the plot.
 */
function readStyle(element: HTMLElement): PlotStyle {
  const computed = getComputedStyle(element);
  const token = (reference: string): string =>
    computed
      .getPropertyValue(reference.replace(/^var\((--[^,)]+).*$/, "$1"))
      .trim();
  const colors = Object.fromEntries(
    Object.entries(colorTokens).map(([role, reference]) => [
      role,
      token(reference),
    ]),
  ) as Record<PlotColorRole, string>;
  return {
    colors,
    text: token(vars.color.onSurfaceMuted),
    grid: token(vars.color.outlineSubtle),
    surface: backgroundBehind(element) ?? token(vars.color.surface),
    fontFamily: computed.fontFamily,
    fontSize: Number.parseFloat(computed.fontSize),
    axisWidth: cssPixels(token(vars.size.plotAxis)),
  };
}

function backgroundBehind(element: HTMLElement): string | null {
  for (
    let current: HTMLElement | null = element;
    current !== null;
    current = current.parentElement
  ) {
    const background = getComputedStyle(current).backgroundColor;
    if (background !== "" && !isTransparent(background)) {
      return background;
    }
  }
  return null;
}

function isTransparent(color: string): boolean {
  return (
    color === "transparent" ||
    /^rgba\(.*,\s*0\)$/.test(color) ||
    /\/\s*0\)$/.test(color)
  );
}

/**
 * A length of a token in CSS pixels: rem by the font size of the root.
 */
function cssPixels(length: string): number {
  const value = Number.parseFloat(length);
  return length.endsWith("rem")
    ? value *
        Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    : value;
}
