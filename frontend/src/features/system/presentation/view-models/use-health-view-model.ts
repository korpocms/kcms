import { useMemo, useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import {
  HEALTH_BUCKET_BOUNDS_MS,
  type HealthHour,
  type HealthOperation,
  type HealthReport,
  type SystemFacade,
  WORKER_LIMIT_MAX,
  WORKER_LIMIT_MIN,
  type WorkerLimitSaveOutcome,
} from "../../domain/public-api/system-facade";
import type {
  HealthCheckRow,
  HealthColor,
  HealthFigures,
  HealthHighlight,
  HealthLimit,
  HealthListItem,
  HealthPanels,
  HealthSeries,
  HealthSlowRow,
  HealthStackedPanel,
  HealthState,
  HealthStatusClass,
  HealthValue,
} from "../views/health-view";
import {
  HEALTH_RANGES,
  type HealthSearch,
  healthRangeOf,
  healthSearchOf,
  healthWindow,
  hoursOf,
} from "./health-range";
import { HEALTH_QUERY_KEY, healthRead } from "./health-queries";

/** The operations a chart of requests shows on their own; the rest is other. */
const TOP_OPERATIONS = 6;

/** The operations the p95 chart shows, one per colour. */
const P95_OPERATIONS = 8;

/** An hour is judged, and its p95 drawn, only with this many requests. */
const MIN_REQUESTS = 5;

/** Server errors pass below this share of the requests, in percent. */
const SERVER_ERROR_LIMIT_PERCENT = 1;

const HOUR_MS = 3_600_000;

const SLOTS: readonly HealthColor[] = [
  "series1",
  "series2",
  "series3",
  "series4",
  "series5",
  "series6",
  "series7",
  "series8",
];

const STATUS_CLASSES: readonly {
  readonly statusClass: HealthStatusClass;
  readonly color: HealthColor;
}[] = [
  { statusClass: "s2xx", color: "series1" },
  { statusClass: "s3xx", color: "series2" },
  { statusClass: "s4xx", color: "series3" },
  { statusClass: "s5xx", color: "failed" },
];

const NO_HIGHLIGHT: HealthHighlight = { kind: "none" };

/**
 * The series the pointer rests on in the list of a stacked panel, or on
 * which the keyboard focus is. The p95 list always has a chosen series,
 * which its chart highlights, so a series hovered there changes nothing.
 */
type SeriesHover =
  | { readonly kind: "none" }
  | {
      readonly kind: "series";
      readonly panel: "byOperation" | "byStatus";
      readonly id: string;
    };

const NO_SERIES_HOVER: SeriesHover = { kind: "none" };

function seriesHoverOf(
  panel: "byOperation" | "byStatus",
  id: string | null,
): SeriesHover {
  return id === null ? NO_SERIES_HOVER : { kind: "series", panel, id };
}

/**
 * The editor of the worker limit while it is open: the text of its field
 * and why saving was refused.
 */
type Editor = {
  readonly value: string;
  readonly error: "none" | "invalid" | "failed";
};

/**
 * The state and actions of the Health page: the range, which the address
 * holds, the figures and panels of its whole UTC hours, the hour the
 * line of the charts stands at, the series chosen in the lists, and the
 * editor of the worker limit for users who may change it (manages).
 * searchOperation is the operation whose p95 is a headline figure and
 * which the p95 chart highlights first.
 *
 * The range ends with the hour that runs now; it is resolved against now
 * when the address changes and with Aktualisieren.
 */
export function useHealthViewModel(
  facade: SystemFacade,
  search: HealthSearch,
  onSearchChange: (search: HealthSearch) => void,
  manages: boolean,
  searchOperation: string,
) {
  const cache = useReadCache();
  const range = healthRangeOf(search);
  const clock = useClock(range);
  const window = healthWindow(range, clock.now);
  const fromMs = window.from.getTime();
  const toMs = window.to.getTime();
  const times = useMemo(
    () => hoursOf({ from: new Date(fromMs), to: new Date(toMs) }),
    [fromMs, toMs],
  );
  const read = healthRead(facade, window);
  const report = useRead(read);
  const [hovered, setHovered] = useState<number | null>(null);
  const [operationHighlight, setOperationHighlight] = useState<string | null>(
    null,
  );
  const [statusHighlight, setStatusHighlight] = useState<string | null>(null);
  const [seriesHover, setSeriesHover] = useState<SeriesHover>(NO_SERIES_HOVER);
  const [p95Choice, setP95Choice] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [toast, setToast] = useState<HealthState["toast"]>({ kind: "none" });

  const save = useChange({
    run: (workerLimit: number | null) => facade.saveWorkerLimit(workerLimit),
    onOutcome: (outcome) => {
      if (outcome.kind !== "saved") {
        const error = saveErrorOf(outcome);
        setEditor((open) => (open === null ? null : { ...open, error }));
        return;
      }
      setEditor(null);
      setToast((last) => ({
        kind: "saved",
        key: last.kind === "saved" ? last.key + 1 : 1,
      }));
      void cache.invalidate(HEALTH_QUERY_KEY);
    },
  });

  const data = latestData(report);
  const derived = useMemo(
    () => (data === undefined ? null : derive(data, times, searchOperation)),
    [data, times, searchOperation],
  );

  const content = ((): HealthState["content"] => {
    if (report.kind === "failed") {
      return {
        kind: "failed",
        retry: report.isRefreshing ? "pending" : "enabled",
      };
    }
    if (derived === null) {
      return { kind: "loading" };
    }
    if (derived.isEmpty) {
      return { kind: "empty" };
    }
    return {
      kind: "loaded",
      panels: panelsOf(derived, times, searchOperation, {
        hovered,
        operationHighlight,
        statusHighlight,
        seriesHover,
        p95Choice,
      }),
    };
  })();

  const workerLimit = ((): HealthState["workerLimit"] => {
    if (!manages) {
      return { kind: "hidden" };
    }
    if (editor === null) {
      return { kind: "closed" };
    }
    return {
      kind: "open",
      value: editor.value,
      error: editor.error,
      submit: save.isRunning ? "pending" : "enabled",
    };
  })();

  const state: HealthState = {
    range,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    content,
    workerLimit,
    toast,
  };

  return {
    state,
    onRangeChange: (id: string) => {
      const chosen = HEALTH_RANGES.find((known) => known === id);
      if (chosen !== undefined) {
        onSearchChange(healthSearchOf(chosen));
      }
    },
    onRefresh: () => {
      // The range moves on to now; figures of the same hours are read
      // anew.
      clock.tick();
      void cache.invalidate(HEALTH_QUERY_KEY);
    },
    onRetry: () => {
      void cache.invalidate(read.key);
    },
    onHover: setHovered,
    onOperationHighlight: (id: string) =>
      setOperationHighlight((current) => (current === id ? null : id)),
    onOperationHover: (id: string | null) =>
      setSeriesHover(seriesHoverOf("byOperation", id)),
    onStatusHighlight: (id: string) =>
      setStatusHighlight((current) => (current === id ? null : id)),
    onStatusHover: (id: string | null) =>
      setSeriesHover(seriesHoverOf("byStatus", id)),
    onP95Select: setP95Choice,
    onWorkerLimitOpen: () => {
      const current = data?.workerLimit ?? null;
      setEditor({
        value: current === null ? "" : String(current),
        error: "none",
      });
    },
    onWorkerLimitClose: () => {
      if (!save.isRunning) {
        setEditor(null);
      }
    },
    onWorkerLimitChange: (value: string) =>
      setEditor((open) => (open === null ? null : { value, error: "none" })),
    onWorkerLimitSave: () => {
      if (editor === null || save.isRunning) {
        return;
      }
      const parsed = workerLimitOf(editor.value);
      if (parsed === undefined) {
        setEditor({ ...editor, error: "invalid" });
        return;
      }
      save.start(parsed);
    },
  };
}

/**
 * The moment the range is resolved against: when the page opened, and
 * again whenever the range changes or tick is called.
 */
function useClock(rangeKey: string) {
  const [clock, setClock] = useState(() => ({ rangeKey, now: new Date() }));
  // Adjusts the state while rendering when the range changed, as React
  // recommends instead of an effect.
  const current =
    clock.rangeKey === rangeKey ? clock : { rangeKey, now: new Date() };
  if (current !== clock) {
    setClock(current);
  }
  return {
    now: current.now,
    tick: () => setClock({ rangeKey, now: new Date() }),
  };
}

/** Why the worker limit was not saved, as the editor shows it. */
function saveErrorOf(
  outcome: Exclude<ReportedOutcome<WorkerLimitSaveOutcome>, { kind: "saved" }>,
): Editor["error"] {
  switch (outcome.kind) {
    case "rejected":
      return "invalid";
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}

/**
 * The worker limit a field holds: null when empty, a whole number from
 * 1 to 64, or undefined for anything else.
 */
function workerLimitOf(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") {
    return null;
  }
  const limit = Number(trimmed);
  return /^\d+$/.test(trimmed) &&
    limit >= WORKER_LIMIT_MIN &&
    limit <= WORKER_LIMIT_MAX
    ? limit
    : undefined;
}

/**
 * What the panels show that does not change with the hovered hour or the
 * chosen series.
 */
type Derived = {
  readonly isEmpty: boolean;
  readonly report: HealthReport;
  /** The figures of each hour of the range, null for an hour without requests. */
  readonly hours: readonly (HealthHour | null)[];
  readonly figures: HealthFigures;
  readonly checks: readonly HealthCheckRow[];
  readonly heatmap: readonly (readonly number[])[];
  readonly byOperation: readonly HealthSeries[];
  readonly byStatus: readonly HealthSeries[];
  readonly p95: readonly HealthSeries[];
  readonly p95Operations: readonly HealthOperation[];
  readonly parallel: readonly HealthSeries[];
  readonly slowest: HealthPanels["slowest"];
};

/**
 * The figures of a report laid out on the hours of the range, times in
 * Unix seconds.
 */
function derive(
  report: HealthReport,
  times: readonly number[],
  searchOperation: string,
): Derived {
  const index = new Map(times.map((time, at) => [time * 1000, at]));
  const hours: (HealthHour | null)[] = times.map(() => null);
  for (const total of report.totals) {
    const at = index.get(total.hour.getTime());
    if (at !== undefined) {
      hours[at] = total;
    }
  }
  const perHour = (
    operation: HealthOperation,
    value: (hour: HealthOperation["hours"][number]) => number | null,
    missing: number | null,
  ): (number | null)[] => {
    const values: (number | null)[] = times.map(() => missing);
    for (const hour of operation.hours) {
      const at = index.get(hour.hour.getTime());
      if (at !== undefined) {
        values[at] = value(hour);
      }
    }
    return values;
  };

  const top = report.operations.slice(0, TOP_OPERATIONS);
  const rest = report.operations.slice(TOP_OPERATIONS);
  const byOperation: HealthSeries[] = top.map((operation, at) => ({
    id: operation.key,
    name: { kind: "operation", key: operation.key },
    color: SLOTS[at] ?? "series1",
    values: perHour(operation, (hour) => hour.requests, 0),
  }));
  if (rest.length > 0) {
    const sums = times.map(() => 0);
    for (const operation of rest) {
      perHour(operation, (hour) => hour.requests, 0).forEach((value, at) => {
        sums[at] = (sums[at] ?? 0) + (value ?? 0);
      });
    }
    byOperation.push({
      id: OTHER,
      name: { kind: "other" },
      color: "other",
      values: sums,
    });
  }

  const p95Operations = report.operations.slice(0, P95_OPERATIONS);
  const p95: HealthSeries[] = p95Operations.map((operation, at) => ({
    id: operation.key,
    name: { kind: "operation", key: operation.key },
    color: SLOTS[at] ?? "series1",
    values: perHour(
      operation,
      (hour) => (hour.requests >= MIN_REQUESTS ? hour.p95Ms : null),
      null,
    ),
  }));

  return {
    isEmpty: report.totals.length === 0,
    report,
    hours,
    figures: figuresOf(report, searchOperation),
    checks: checksOf(report),
    heatmap: hours.map(
      (hour) =>
        hour?.buckets ?? HEALTH_BUCKET_BOUNDS_MS.map(() => 0).concat([0]),
    ),
    byOperation,
    byStatus: STATUS_CLASSES.map(({ statusClass, color }) => ({
      id: statusClass,
      name: { kind: "status", statusClass },
      color,
      values: hours.map((hour) => hour?.status[statusClass] ?? 0),
    })),
    p95,
    p95Operations,
    parallel: [
      {
        id: "average",
        name: { kind: "average" },
        color: "series1",
        // The summed duration of an hour divided by the hour is the
        // average number of requests running at a time.
        values: hours.map(
          (hour) =>
            Math.round(((hour?.durationSumMs ?? 0) / HOUR_MS) * 100) / 100,
        ),
      },
      {
        id: "peak",
        name: { kind: "peak" },
        color: "series2",
        values: hours.map((hour) => hour?.parallelPeak ?? null),
      },
    ],
    slowest:
      report.slowest.length === 0
        ? { kind: "empty" }
        : {
            kind: "loaded",
            rows: report.slowest.map(
              (request, at): HealthSlowRow => ({
                id: String(at),
                time: request.time,
                operation: request.operation,
                durationMs: request.durationMs,
                databaseMs: request.databaseMs,
                queries: request.queries,
                status: request.status,
                correlation:
                  request.correlation === null
                    ? { kind: "none" }
                    : { kind: "log", id: request.correlation },
              }),
            ),
          },
  };
}

/** The ID of the series that sums up the operations beyond the top ones. */
const OTHER = "other";

function limitOf(value: number | null): HealthLimit {
  return value === null ? { kind: "none" } : { kind: "set", value };
}

/** The four headline figures of a report. */
function figuresOf(
  report: HealthReport,
  searchOperation: string,
): HealthFigures {
  const runs = report.checks.flatMap((check) => check.runs);
  const failedHours = runs
    .filter((run) => run.state === "failed")
    .reduce(
      (sum, run) => sum + (run.to.getTime() - run.from.getTime()) / HOUR_MS,
      0,
    );
  const search = report.operations.find(
    (operation) => operation.key === searchOperation,
  );
  const requests = report.totals.reduce((sum, hour) => sum + hour.requests, 0);
  const serverErrors = report.totals.reduce(
    (sum, hour) => sum + hour.status.s5xx,
    0,
  );
  const peaks = report.totals.flatMap((hour) =>
    hour.parallelPeak === null ? [] : [hour.parallelPeak],
  );
  const peak = peaks.length === 0 ? null : Math.max(...peaks);
  const percent =
    requests === 0
      ? null
      : Math.round((serverErrors / requests) * 100 * 100) / 100;
  return {
    failedCheckHours:
      runs.length === 0
        ? { kind: "none" }
        : {
            kind: "measured",
            hours: failedHours,
            judgement: failedHours === 0 ? "passed" : "failed",
          },
    searchP95:
      search === undefined
        ? { kind: "none" }
        : {
            kind: "measured",
            p95Ms: search.p95Ms,
            budget: limitOf(search.budgetMs),
            judgement:
              search.budgetMs === null
                ? "none"
                : search.p95Ms <= search.budgetMs
                  ? "passed"
                  : "failed",
          },
    serverErrors:
      percent === null
        ? { kind: "none" }
        : {
            kind: "measured",
            percent,
            judgement:
              serverErrors / requests < SERVER_ERROR_LIMIT_PERCENT / 100
                ? "passed"
                : "failed",
          },
    peakParallel:
      peak === null
        ? { kind: "none" }
        : {
            kind: "measured",
            peak,
            limit: limitOf(report.workerLimit),
            judgement:
              report.workerLimit === null
                ? "none"
                : peak <= report.workerLimit
                  ? "passed"
                  : "failed",
          },
  };
}

/** The rows of the checks, with their runs in Unix seconds. */
function checksOf(report: HealthReport): readonly HealthCheckRow[] {
  return report.checks.map((check) => checkRowOf(check, report));
}

function checkRowOf(
  check: HealthReport["checks"][number],
  report: HealthReport,
): HealthCheckRow {
  const runs = check.runs.map((run) => ({
    from: run.from.getTime() / 1000,
    to: run.to.getTime() / 1000,
    state: run.state,
  }));
  switch (check.check) {
    case "serverErrors":
      return { id: "serverErrors", name: { kind: "serverErrors" }, runs };
    case "workerLimit":
      return {
        id: "workerLimit",
        name: { kind: "workerLimit", limit: limitOf(report.workerLimit) },
        runs,
      };
    case "budget": {
      const operation = check.operation ?? "";
      const budget =
        report.operations.find((known) => known.key === operation)?.budgetMs ??
        null;
      return {
        id: `budget:${operation}`,
        name: { kind: "budget", operation, budget: limitOf(budget) },
        runs,
      };
    }
  }
}

/**
 * The panels for the hovered hour and the chosen series. The lists show
 * the values of the hovered hour, or of the range while no hour is.
 */
function panelsOf(
  derived: Derived,
  times: readonly number[],
  searchOperation: string,
  choice: {
    readonly hovered: number | null;
    readonly operationHighlight: string | null;
    readonly statusHighlight: string | null;
    readonly seriesHover: SeriesHover;
    readonly p95Choice: string | null;
  },
): HealthPanels {
  const report = derived.report;
  const at = choice.hovered === null ? -1 : times.indexOf(choice.hovered);
  const hovering = at >= 0;
  const valueAt = (series: HealthSeries, total: number | null): HealthValue => {
    const value = hovering ? (series.values[at] ?? null) : total;
    return value === null ? { kind: "none" } : { kind: "value", value };
  };
  const operationTotal = (id: string): number =>
    id === OTHER
      ? report.operations
          .slice(TOP_OPERATIONS)
          .reduce((sum, operation) => sum + operation.requests, 0)
      : (report.operations.find((operation) => operation.key === id)
          ?.requests ?? 0);
  const statusTotal = (statusClass: HealthStatusClass): number =>
    report.totals.reduce((sum, hour) => sum + hour.status[statusClass], 0);
  const p95Ids = derived.p95Operations.map((operation) => operation.key);
  const selected =
    (choice.p95Choice !== null && p95Ids.includes(choice.p95Choice)
      ? choice.p95Choice
      : null) ??
    (p95Ids.includes(searchOperation) ? searchOperation : null) ??
    p95Ids[0] ??
    null;
  const selectedBudget =
    derived.p95Operations.find((operation) => operation.key === selected)
      ?.budgetMs ?? null;

  return {
    times,
    hover:
      hovering && choice.hovered !== null
        ? { kind: "hour", time: new Date(choice.hovered * 1000) }
        : { kind: "none" },
    figures: derived.figures,
    checks: derived.checks,
    heatmap: derived.heatmap,
    bucketBoundsMs: HEALTH_BUCKET_BOUNDS_MS,
    byOperation: {
      series: derived.byOperation,
      list: derived.byOperation.map(
        (series): HealthListItem => ({
          id: series.id,
          name: series.name,
          color: series.color,
          value: valueAt(series, operationTotal(series.id)),
        }),
      ),
      ...highlightsOf(
        choice.operationHighlight,
        hoveredIn("byOperation", choice.seriesHover),
        derived.byOperation,
      ),
    },
    byStatus: {
      series: derived.byStatus,
      list: derived.byStatus.map((series, index) => ({
        id: series.id,
        name: series.name,
        color: series.color,
        value: valueAt(
          series,
          statusTotal(STATUS_CLASSES[index]?.statusClass ?? "s2xx"),
        ),
      })),
      ...highlightsOf(
        choice.statusHighlight,
        hoveredIn("byStatus", choice.seriesHover),
        derived.byStatus,
      ),
    },
    p95: {
      series: derived.p95,
      list: derived.p95.map((series, index) => ({
        id: series.id,
        name: series.name,
        color: series.color,
        value: valueAt(series, derived.p95Operations[index]?.p95Ms ?? null),
      })),
      selected:
        selected === null ? NO_HIGHLIGHT : { kind: "series", id: selected },
      budget: limitOf(selectedBudget),
    },
    parallel: {
      series: derived.parallel,
      limit: limitOf(report.workerLimit),
    },
    operations: report.operations.map((operation) => ({
      key: operation.key,
      requests: operation.requests,
      databaseAvgMs: operation.databaseAvgMs,
      phpAvgMs: operation.phpAvgMs,
      queriesAvg: operation.queriesAvg,
      p50Ms: operation.p50Ms,
      p95Ms: operation.p95Ms,
      maxMs: operation.maxMs,
    })),
    slowest: derived.slowest,
  };
}

function highlightOf(
  id: string | null,
  series: readonly HealthSeries[],
): HealthHighlight {
  return id !== null && series.some((entry) => entry.id === id)
    ? { kind: "series", id }
    : NO_HIGHLIGHT;
}

/** The series hovered in the list of panel, or null. */
function hoveredIn(
  panel: "byOperation" | "byStatus",
  hover: SeriesHover,
): string | null {
  switch (hover.kind) {
    case "none":
      return null;
    case "series":
      return hover.panel === panel ? hover.id : null;
  }
}

/**
 * The series chosen in a list, and the one its chart highlights: the
 * chosen one, or while none is, the hovered one, shown as if chosen.
 */
function highlightsOf(
  selectedId: string | null,
  hoveredId: string | null,
  series: readonly HealthSeries[],
): Pick<HealthStackedPanel, "selected" | "highlight"> {
  const selected = highlightOf(selectedId, series);
  return {
    selected,
    highlight:
      selected.kind === "none" ? highlightOf(hoveredId, series) : selected,
  };
}
