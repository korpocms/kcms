import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import {
  type DashboardFigure,
  type DashboardPanel,
  OrgDashboard,
} from "../../../../design-system/organisms/dashboard/org-dashboard.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgHeatmapChart } from "../../../../design-system/organisms/heatmap-chart/org-heatmap-chart.tsx";
import type { PageHeaderAction } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import {
  OrgSeriesList,
  type SeriesListItem,
} from "../../../../design-system/organisms/series-list/org-series-list.tsx";
import {
  OrgStateTimeline,
  type StateTimelineRow,
} from "../../../../design-system/organisms/state-timeline/org-state-timeline.tsx";
import {
  OrgTimeSeriesChart,
  type TimeSeries,
} from "../../../../design-system/organisms/time-series-chart/org-time-series-chart.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { systemMessages } from "../messages/system-messages";

/**
 * A range of the page: the last 24 hours, or the last 7, 30, or 90 days.
 */
export type HealthRangeChoice = "24h" | "7d" | "30d" | "90d";

/**
 * The colour of a series by its place: series1 to series8 in their order,
 * other for the rest summed up, failed for server errors.
 */
export type HealthColor =
  | "series1"
  | "series2"
  | "series3"
  | "series4"
  | "series5"
  | "series6"
  | "series7"
  | "series8"
  | "other"
  | "failed";

/** A judgement of a figure: passed, failed, or not judged. */
export type HealthJudgement = "passed" | "failed" | "none";

/** A requests status class. */
export type HealthStatusClass = "s2xx" | "s3xx" | "s4xx" | "s5xx";

/**
 * What a series stands for: an operation by its key, the rest of the
 * operations, a status class, or the average or peak of parallel
 * requests.
 */
export type HealthSeriesName =
  | { readonly kind: "operation"; readonly key: string }
  | { readonly kind: "other" }
  | { readonly kind: "status"; readonly statusClass: HealthStatusClass }
  | { readonly kind: "average" }
  | { readonly kind: "peak" };

/** A series of a chart: one value per hour, null for a gap. */
export type HealthSeries = {
  readonly id: string;
  readonly name: HealthSeriesName;
  readonly color: HealthColor;
  readonly values: readonly (number | null)[];
};

/** A value that may be missing, such as in an hour without requests. */
export type HealthValue =
  | { readonly kind: "none" }
  | { readonly kind: "value"; readonly value: number };

/** A series in the list beside a chart, with its value to show. */
export type HealthListItem = {
  readonly id: string;
  readonly name: HealthSeriesName;
  readonly color: HealthColor;
  readonly value: HealthValue;
};

/**
 * The series a chart highlights, such as the one chosen in its list.
 */
export type HealthHighlight =
  | { readonly kind: "none" }
  | { readonly kind: "series"; readonly id: string };

/** A limit, such as a budget or the worker limit, if one is set. */
export type HealthLimit =
  | { readonly kind: "none" }
  | { readonly kind: "set"; readonly value: number };

/**
 * The four headline figures of the range.
 */
export type HealthFigures = {
  /** The hours in which at least one check failed. */
  readonly failedCheckHours:
    | { readonly kind: "none" }
    | {
        readonly kind: "measured";
        readonly hours: number;
        readonly judgement: "passed" | "failed";
      };
  /** The p95 of v1/omnisearch.query against its budget. */
  readonly searchP95:
    | { readonly kind: "none" }
    | {
        readonly kind: "measured";
        readonly p95Ms: number;
        readonly budget: HealthLimit;
        readonly judgement: HealthJudgement;
      };
  /** The share of requests answered with a 5xx status, in percent. */
  readonly serverErrors:
    | { readonly kind: "none" }
    | {
        readonly kind: "measured";
        readonly percent: number;
        readonly judgement: "passed" | "failed";
      };
  /** The most parallel requests of an hour against the worker limit. */
  readonly peakParallel:
    | { readonly kind: "none" }
    | {
        readonly kind: "measured";
        readonly peak: number;
        readonly limit: HealthLimit;
        readonly judgement: HealthJudgement;
      };
};

/**
 * A row of the checks: what it checks and the runs of hours with the
 * same result, from and to as Unix seconds, to not included.
 */
export type HealthCheckRow = {
  readonly id: string;
  readonly name:
    | { readonly kind: "serverErrors" }
    | {
        readonly kind: "budget";
        readonly operation: string;
        readonly budget: HealthLimit;
      }
    | { readonly kind: "workerLimit"; readonly limit: HealthLimit };
  readonly runs: readonly {
    readonly from: number;
    readonly to: number;
    readonly state: "passed" | "failed";
  }[];
};

/** The times of one operation over the range. */
export type HealthOperationTimes = {
  readonly key: string;
  readonly requests: number;
  readonly databaseAvgMs: number;
  readonly phpAvgMs: number;
  readonly queriesAvg: number;
  readonly p50Ms: number;
  readonly p95Ms: number;
  readonly maxMs: number;
};

/**
 * A request that took longer than its budget; correlation leads to the
 * technical log for users who may read it.
 */
export type HealthSlowRow = {
  readonly id: string;
  readonly time: Date;
  readonly operation: string;
  readonly durationMs: number;
  readonly databaseMs: number;
  readonly queries: number;
  readonly status: number;
  readonly correlation:
    | { readonly kind: "none" }
    | { readonly kind: "log"; readonly id: string };
};

/**
 * A stacked chart with the list of its series beside it. selected is the
 * series chosen in the list; highlight is the one the chart highlights:
 * the chosen one, or while none is, the one the pointer rests on in the
 * list.
 */
export type HealthStackedPanel = {
  readonly series: readonly HealthSeries[];
  readonly list: readonly HealthListItem[];
  readonly selected: HealthHighlight;
  readonly highlight: HealthHighlight;
};

/**
 * The panels of the range. times are the starts of its hours in Unix
 * seconds; every series holds one value per hour. hover is the hour the
 * charts' line stands at, whose values the lists show instead of the
 * values of the range.
 */
export type HealthPanels = {
  readonly times: readonly number[];
  readonly hover:
    | { readonly kind: "none" }
    | { readonly kind: "hour"; readonly time: Date };
  readonly figures: HealthFigures;
  readonly checks: readonly HealthCheckRow[];
  /** The requests per hour and duration bucket. */
  readonly heatmap: readonly (readonly number[])[];
  readonly bucketBoundsMs: readonly number[];
  readonly byOperation: HealthStackedPanel;
  readonly byStatus: HealthStackedPanel;
  readonly p95: {
    readonly series: readonly HealthSeries[];
    readonly list: readonly HealthListItem[];
    readonly selected: HealthHighlight;
    /** The budget of the selected operation. */
    readonly budget: HealthLimit;
  };
  readonly parallel: {
    readonly series: readonly HealthSeries[];
    readonly limit: HealthLimit;
  };
  readonly operations: readonly HealthOperationTimes[];
  readonly slowest:
    | { readonly kind: "empty" }
    | { readonly kind: "loaded"; readonly rows: readonly HealthSlowRow[] };
};

/**
 * The editor of the worker limit: hidden for users who may not change
 * it, closed, or open with the text of its field and why it was refused.
 */
export type WorkerLimitEditor =
  | { readonly kind: "hidden" }
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly value: string;
      readonly error: "none" | "invalid" | "failed";
      readonly submit: "enabled" | "pending";
    };

/**
 * What the Health page shows: its range, the panels or why there are
 * none, the editor of the worker limit, and the toast of the last save.
 */
export type HealthState = {
  readonly range: HealthRangeChoice;
  /** The IANA time zone the charts show their times in. */
  readonly timeZone: string;
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed"; readonly retry: "enabled" | "pending" }
    | { readonly kind: "empty" }
    | { readonly kind: "loaded"; readonly panels: HealthPanels };
  readonly workerLimit: WorkerLimitEditor;
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof systemMessages)["de-DE"]["health"];

type Format = ReturnType<typeof useFormat>;

type Props = {
  state: HealthState;
  /** Gets the ID of the chosen range: one of HealthRangeChoice. */
  onRangeChange: (range: string) => void;
  onRefresh: () => void;
  onRetry: () => void;
  /** The hour at the line of the charts, Unix seconds, or null. */
  onHover: (time: number | null) => void;
  onOperationHighlight: (id: string) => void;
  /** The operation the pointer rests on in its list, or null. */
  onOperationHover: (id: string | null) => void;
  onStatusHighlight: (id: string) => void;
  /** The status class the pointer rests on in its list, or null. */
  onStatusHover: (id: string | null) => void;
  onP95Select: (id: string) => void;
  onWorkerLimitOpen: () => void;
  onWorkerLimitClose: () => void;
  onWorkerLimitChange: (value: string) => void;
  onWorkerLimitSave: () => void;
  /** The address of the technical log for a request's correlation ID. */
  logHref: (correlation: string) => string;
};

const RANGES: readonly HealthRangeChoice[] = ["24h", "7d", "30d", "90d"];

/** The columns of the table of times per operation, in their order. */
const TIMES_COLUMNS = [
  "operation",
  "requests",
  "database",
  "php",
  "queries",
  "p50",
  "p95",
  "max",
] as const;

const TIMES_ALIGN = {
  operation: "start",
  requests: "end",
  database: "end",
  php: "end",
  queries: "end",
  p50: "end",
  p95: "end",
  max: "end",
} as const;

/** The columns of the table of the slowest requests, in their order. */
const SLOWEST_COLUMNS = [
  "time",
  "operation",
  "duration",
  "database",
  "queries",
  "status",
  "log",
] as const;

const SLOWEST_ALIGN = {
  time: "start",
  operation: "start",
  duration: "end",
  database: "end",
  queries: "end",
  status: "end",
  log: "start",
} as const;

/** Moves the line of every chart of the page together. */
const SYNC_KEY = "health";

/**
 * The Health page of ADR 045: the range, four headline figures, and the
 * panels of the checks, the response times, the requests by operation
 * and by status class, the p95 per operation, the parallel requests, the
 * database and PHP time per operation, and the slowest requests. Users
 * who may change the worker limit set it in a dialog.
 */
export function HealthView(props: Props): ReactElement {
  const messages = useMessages(systemMessages).health;
  const format = useFormat();
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.title}
          description={messages.description}
          primaryAction={workerLimitAction(props, messages)}
          secondaryActions={[
            { label: messages.refresh, onPress: props.onRefresh },
          ]}
        />
      }
      toolbar={
        <AtomSelect
          label={messages.range}
          value={props.state.range}
          options={RANGES.map((range) => ({
            value: range,
            label: messages.ranges[range],
          }))}
          onChange={props.onRangeChange}
        />
      }
      content={content(props, messages, format)}
      overlays={
        <>
          {workerLimitDialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function workerLimitAction(
  props: Props,
  messages: Messages,
): PageHeaderAction | undefined {
  switch (props.state.workerLimit.kind) {
    case "hidden":
      return undefined;
    case "closed":
    case "open":
      return {
        label: messages.workerLimit.open,
        onPress: props.onWorkerLimitOpen,
      };
  }
}

function content(props: Props, messages: Messages, format: Format): ReactNode {
  const state = props.state.content;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return (
        <>
          <MolNotice tone="danger" text={messages.loadFailed} />
          <AtomButton
            label={messages.retry}
            appearance="secondary"
            state={state.retry}
            onPress={props.onRetry}
          />
        </>
      );
    case "empty":
      return (
        <OrgEmptyState
          glyph={glyphs.chart}
          title={messages.emptyTitle}
          message={messages.emptyMessage}
        />
      );
    case "loaded":
      return (
        <OrgDashboard
          figuresTitle={messages.figures}
          figures={figures(state.panels.figures, messages, format)}
          panelsTitle={messages.panels}
          panels={panels(state.panels, props, messages, format)}
        />
      );
  }
}

function figures(
  figures: HealthFigures,
  messages: Messages,
  format: Format,
): readonly DashboardFigure[] {
  return [
    failedHoursFigure(figures.failedCheckHours, messages, format),
    searchFigure(figures.searchP95, messages, format),
    serverErrorsFigure(figures.serverErrors, messages, format),
    peakFigure(figures.peakParallel, messages, format),
  ];
}

function failedHoursFigure(
  figure: HealthFigures["failedCheckHours"],
  messages: Messages,
  format: Format,
): DashboardFigure {
  const base = {
    id: "failedCheckHours",
    label: messages.failedHours,
    comparison: messages.failedHoursComparison,
  };
  switch (figure.kind) {
    case "none":
      return {
        ...base,
        value: messages.noData,
        status: "none",
        statusLabel: messages.notJudged,
      };
    case "measured":
      return {
        ...base,
        value: format.number(figure.hours),
        status: figure.judgement,
        statusLabel: failedHoursLabel(figure.judgement, messages),
      };
  }
}

function failedHoursLabel(
  judgement: "passed" | "failed",
  messages: Messages,
): string {
  switch (judgement) {
    case "passed":
      return messages.failedHoursPassed;
    case "failed":
      return messages.failedHoursFailed;
  }
}

function searchFigure(
  figure: HealthFigures["searchP95"],
  messages: Messages,
  format: Format,
): DashboardFigure {
  const base = { id: "searchP95", label: messages.searchP95 };
  switch (figure.kind) {
    case "none":
      return {
        ...base,
        value: messages.noData,
        status: "none",
        statusLabel: messages.notJudged,
      };
    case "measured":
      return {
        ...base,
        value: messages.milliseconds(format.number(figure.p95Ms)),
        comparison: budgetText(figure.budget, messages, format),
        status: figure.judgement,
        statusLabel: budgetLabel(figure.judgement, messages),
      };
  }
}

function budgetText(
  budget: HealthLimit,
  messages: Messages,
  format: Format,
): string {
  switch (budget.kind) {
    case "none":
      return messages.noBudget;
    case "set":
      return messages.budget(format.number(budget.value));
  }
}

function budgetLabel(judgement: HealthJudgement, messages: Messages): string {
  switch (judgement) {
    case "passed":
      return messages.inBudget;
    case "failed":
      return messages.overBudget;
    case "none":
      return messages.notJudged;
  }
}

function serverErrorsFigure(
  figure: HealthFigures["serverErrors"],
  messages: Messages,
  format: Format,
): DashboardFigure {
  const base = {
    id: "serverErrors",
    label: messages.serverErrors,
    comparison: messages.serverErrorsComparison,
  };
  switch (figure.kind) {
    case "none":
      return {
        ...base,
        value: messages.noData,
        status: "none",
        statusLabel: messages.notJudged,
      };
    case "measured":
      return {
        ...base,
        value: messages.percent(format.number(figure.percent)),
        status: figure.judgement,
        statusLabel: serverErrorsLabel(figure.judgement, messages),
      };
  }
}

function serverErrorsLabel(
  judgement: "passed" | "failed",
  messages: Messages,
): string {
  switch (judgement) {
    case "passed":
      return messages.serverErrorsPassed;
    case "failed":
      return messages.serverErrorsFailed;
  }
}

function peakFigure(
  figure: HealthFigures["peakParallel"],
  messages: Messages,
  format: Format,
): DashboardFigure {
  const base = { id: "peakParallel", label: messages.peak };
  switch (figure.kind) {
    case "none":
      return {
        ...base,
        value: messages.noData,
        status: "none",
        statusLabel: messages.notJudged,
      };
    case "measured":
      return {
        ...base,
        value: format.number(figure.peak),
        comparison: limitText(figure.limit, messages, format),
        status: figure.judgement,
        statusLabel: limitLabel(figure.judgement, messages),
      };
  }
}

function limitText(
  limit: HealthLimit,
  messages: Messages,
  format: Format,
): string {
  switch (limit.kind) {
    case "none":
      return messages.noWorkerLimit;
    case "set":
      return messages.workerLimitComparison(format.number(limit.value));
  }
}

function limitLabel(judgement: HealthJudgement, messages: Messages): string {
  switch (judgement) {
    case "passed":
      return messages.withinLimit;
    case "failed":
      return messages.overLimit;
    case "none":
      return messages.notJudged;
  }
}

function panels(
  panels: HealthPanels,
  props: Props,
  messages: Messages,
  format: Format,
): readonly DashboardPanel[] {
  const timeZone = props.state.timeZone;
  const views = messages.views;
  return [
    {
      id: "checks",
      content: (
        <OrgStateTimeline
          label={messages.checks}
          times={panels.times}
          rows={panels.checks.map((row) => checkRow(row, messages, format))}
          states={messages.checkStates}
          timeZone={timeZone}
          syncKey={SYNC_KEY}
          onHover={props.onHover}
          views={{
            label: views.label,
            chart: views.chart,
            table: views.table,
            ...messages.checkViews,
          }}
        />
      ),
    },
    {
      id: "heatmap",
      content: (
        <OrgHeatmapChart
          label={messages.heatmap}
          axisLabel={messages.heatmapAxis}
          times={panels.times}
          bucketBoundsMs={panels.bucketBoundsMs}
          counts={panels.heatmap}
          countLabel={messages.heatmapCount}
          timeZone={timeZone}
          syncKey={SYNC_KEY}
          onHover={props.onHover}
          views={views}
        />
      ),
    },
    stackedPanel(
      "byOperation",
      messages.byOperation,
      panels.byOperation,
      props.onOperationHighlight,
      props.onOperationHover,
      panels,
      props,
      messages,
      format,
    ),
    stackedPanel(
      "byStatus",
      messages.byStatus,
      panels.byStatus,
      props.onStatusHighlight,
      props.onStatusHover,
      panels,
      props,
      messages,
      format,
    ),
    {
      id: "p95",
      content: (
        <OrgTimeSeriesChart
          label={messages.p95}
          axisLabel={messages.p95Axis}
          times={panels.times}
          series={panels.p95.series.map((entry) => series(entry, messages))}
          kind="line"
          unit="milliseconds"
          scale="log"
          timeZone={timeZone}
          threshold={threshold(panels.p95.budget, messages.budgetLine)}
          highlightedId={highlighted(panels.p95.selected)}
          syncKey={SYNC_KEY}
          onHover={props.onHover}
          hasLegend={false}
          views={views}
        />
      ),
      aside: (
        <OrgSeriesList
          label={listLabel(
            panels.hover,
            messages.p95InRange,
            messages.p95At,
            format,
          )}
          items={panels.p95.list.map((item) =>
            listItem(item, messages, (value) =>
              messages.milliseconds(format.number(value)),
            ),
          )}
          shape="line"
          selectedId={highlighted(panels.p95.selected)}
          onSelect={props.onP95Select}
        />
      ),
    },
    {
      id: "parallel",
      content: (
        <OrgTimeSeriesChart
          label={messages.parallel}
          axisLabel={messages.parallelAxis}
          times={panels.times}
          series={panels.parallel.series.map((entry) =>
            series(entry, messages),
          )}
          kind="line"
          unit="count"
          timeZone={timeZone}
          threshold={threshold(panels.parallel.limit, messages.workerLimitLine)}
          syncKey={SYNC_KEY}
          onHover={props.onHover}
          views={views}
        />
      ),
    },
    {
      id: "times",
      title: messages.times,
      content: timesTable(panels.operations, messages, format),
    },
    {
      id: "slowest",
      title: messages.slowest,
      content: slowestTable(panels.slowest, props, messages, format),
    },
  ];
}

function stackedPanel(
  id: string,
  label: string,
  panel: HealthStackedPanel,
  onSelect: (id: string) => void,
  onHoverChange: (id: string | null) => void,
  panels: HealthPanels,
  props: Props,
  messages: Messages,
  format: Format,
): DashboardPanel {
  return {
    id,
    content: (
      <OrgTimeSeriesChart
        label={label}
        axisLabel={messages.requestsAxis}
        times={panels.times}
        series={panel.series.map((entry) => series(entry, messages))}
        kind="stacked-area"
        unit="count"
        timeZone={props.state.timeZone}
        highlightedId={highlighted(panel.highlight)}
        syncKey={SYNC_KEY}
        onHover={props.onHover}
        hasLegend={false}
        views={messages.views}
      />
    ),
    aside: (
      <OrgSeriesList
        label={listLabel(
          panels.hover,
          messages.requestsInRange,
          messages.requestsAt,
          format,
        )}
        items={panel.list.map((item) =>
          listItem(item, messages, (value) => format.number(value)),
        )}
        shape="area"
        selectedId={highlighted(panel.selected)}
        onSelect={onSelect}
        onHoverChange={onHoverChange}
      />
    ),
  };
}

/** What the values of a list are: of the range, or of the hovered hour. */
function listLabel(
  hover: HealthPanels["hover"],
  inRange: string,
  at: (time: string) => string,
  format: Format,
): string {
  switch (hover.kind) {
    case "none":
      return inRange;
    case "hour":
      return at(format.dateTime(hover.time, "short"));
  }
}

function series(entry: HealthSeries, messages: Messages): TimeSeries {
  return {
    id: entry.id,
    label: seriesLabel(entry.name, messages),
    values: entry.values,
    color: entry.color,
  };
}

function listItem(
  item: HealthListItem,
  messages: Messages,
  formatValue: (value: number) => string,
): SeriesListItem {
  return {
    id: item.id,
    label: seriesLabel(item.name, messages),
    value: valueText(item.value, messages, formatValue),
    color: item.color,
  };
}

function valueText(
  value: HealthValue,
  messages: Messages,
  formatValue: (value: number) => string,
): string {
  switch (value.kind) {
    case "none":
      return messages.noValue;
    case "value":
      return formatValue(value.value);
  }
}

function seriesLabel(name: HealthSeriesName, messages: Messages): string {
  switch (name.kind) {
    case "operation":
      return name.key;
    case "other":
      return messages.other;
    case "status":
      return messages.statusClasses[name.statusClass];
    case "average":
      return messages.average;
    case "peak":
      return messages.peakSeries;
  }
}

function highlighted(highlight: HealthHighlight): string | undefined {
  switch (highlight.kind) {
    case "none":
      return undefined;
    case "series":
      return highlight.id;
  }
}

function threshold(
  limit: HealthLimit,
  label: string,
): { label: string; value: number } | undefined {
  switch (limit.kind) {
    case "none":
      return undefined;
    case "set":
      return { label, value: limit.value };
  }
}

function checkRow(
  row: HealthCheckRow,
  messages: Messages,
  format: Format,
): StateTimelineRow {
  return {
    id: row.id,
    label: checkLabel(row.name, messages, format),
    runs: row.runs,
  };
}

function checkLabel(
  name: HealthCheckRow["name"],
  messages: Messages,
  format: Format,
): string {
  switch (name.kind) {
    case "serverErrors":
      return messages.checkServerErrors;
    case "budget":
      return messages.checkBudget(
        name.operation,
        limitValue(name.budget, messages, format),
      );
    case "workerLimit":
      return messages.checkWorkerLimit(
        limitValue(name.limit, messages, format),
      );
  }
}

function limitValue(
  limit: HealthLimit,
  messages: Messages,
  format: Format,
): string {
  switch (limit.kind) {
    case "none":
      return messages.noValue;
    case "set":
      return format.number(limit.value);
  }
}

function timesTable(
  operations: readonly HealthOperationTimes[],
  messages: Messages,
  format: Format,
): ReactElement {
  const columns = messages.timesColumns;
  const ms = (value: number): string =>
    messages.milliseconds(format.number(value));
  return (
    <OrgDataTable
      label={messages.times}
      state="loaded"
      loadingLabel={messages.loading}
      empty={null}
      columns={TIMES_COLUMNS.map((id) => ({
        id,
        label: columns[id],
        align: TIMES_ALIGN[id],
      }))}
      rows={operations.map((operation) => ({
        id: operation.key,
        cells: [
          operation.key,
          format.number(operation.requests),
          ms(operation.databaseAvgMs),
          ms(operation.phpAvgMs),
          format.number(operation.queriesAvg),
          ms(operation.p50Ms),
          ms(operation.p95Ms),
          ms(operation.maxMs),
        ],
      }))}
    />
  );
}

function slowestTable(
  slowest: HealthPanels["slowest"],
  props: Props,
  messages: Messages,
  format: Format,
): ReactElement {
  const columns = messages.slowestColumns;
  const tableColumns = SLOWEST_COLUMNS.map((id) => ({
    id,
    label: columns[id],
    align: SLOWEST_ALIGN[id],
  }));
  switch (slowest.kind) {
    case "empty":
      return (
        <OrgDataTable
          label={messages.slowest}
          state="empty"
          loadingLabel={messages.loading}
          empty={<MolNotice tone="info" text={messages.slowestEmpty} />}
          columns={tableColumns}
          rows={[]}
        />
      );
    case "loaded":
      return (
        <OrgDataTable
          label={messages.slowest}
          state="loaded"
          loadingLabel={messages.loading}
          empty={null}
          columns={tableColumns}
          rows={slowest.rows.map((row) => ({
            id: row.id,
            cells: [
              format.dateTime(row.time, "short"),
              row.operation,
              messages.milliseconds(format.number(row.durationMs)),
              messages.milliseconds(format.number(row.databaseMs)),
              format.number(row.queries),
              String(row.status),
              logLink(row.correlation, props, messages),
            ],
          }))}
        />
      );
  }
}

function logLink(
  correlation: HealthSlowRow["correlation"],
  props: Props,
  messages: Messages,
): ReactNode {
  switch (correlation.kind) {
    case "none":
      return messages.noLog;
    case "log":
      return (
        <AtomLink
          label={messages.showInLog}
          href={props.logHref(correlation.id)}
        />
      );
  }
}

function workerLimitDialog(props: Props, messages: Messages): ReactNode {
  const editor = props.state.workerLimit;
  const texts = messages.workerLimit;
  switch (editor.kind) {
    case "hidden":
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen={true}
          title={texts.title}
          description={texts.description}
          notice={saveFailure(editor.error, texts.failed)}
          fields={
            <MolTextField
              label={texts.field}
              value={editor.value}
              hint={texts.hint}
              autoComplete="off"
              error={fieldError(editor.error, texts.invalid)}
              onChange={props.onWorkerLimitChange}
            />
          }
          submitLabel={texts.save}
          cancelLabel={texts.cancel}
          submitState={editor.submit}
          onSubmit={props.onWorkerLimitSave}
          onClose={props.onWorkerLimitClose}
        />
      );
  }
}

function saveFailure(
  error: "none" | "invalid" | "failed",
  text: string,
): ReactNode {
  switch (error) {
    case "none":
    case "invalid":
      return undefined;
    case "failed":
      return <MolNotice tone="danger" text={text} />;
  }
}

function fieldError(
  error: "none" | "invalid" | "failed",
  text: string,
): string | undefined {
  switch (error) {
    case "none":
    case "failed":
      return undefined;
    case "invalid":
      return text;
  }
}

function toastState(
  toast: HealthState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.workerLimit.saved,
      };
  }
}
