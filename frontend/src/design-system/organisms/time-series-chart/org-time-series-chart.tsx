import { type ReactElement, useState } from "react";
import { AtomPlot } from "../../atoms/plot/atom-plot.tsx";
import type { PlotThreshold } from "../../atoms/plot/plot.ts";
import { usePlotFormat } from "../../atoms/plot/plot-format.ts";
import type { PlotColorRole } from "../../atoms/plot/roles/plot-color-role.ts";
import type { PlotKindRole } from "../../atoms/plot/roles/plot-kind-role.ts";
import type { PlotScaleRole } from "../../atoms/plot/roles/plot-scale-role.ts";
import type { PlotUnitRole } from "../../atoms/plot/roles/plot-unit-role.ts";
import { AtomSwatch } from "../../atoms/swatch/atom-swatch.tsx";
import { AtomTable } from "../../atoms/table/atom-table.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomToggleGroup } from "../../atoms/toggle-group/atom-toggle-group.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import {
  chart,
  header,
  legend,
  legendEntry,
  table,
} from "./org-time-series-chart.css.ts";

/**
 * A series of a time series chart: one value per time, null where there
 * is none. Without a colour, the series takes the categorical slot of its
 * place: the first series1, the second series2, and so on.
 */
export type TimeSeries = {
  readonly id: string;
  readonly label: string;
  readonly values: readonly (number | null)[];
  readonly color?: PlotColorRole;
};

/**
 * The texts of the switch between chart and table: label names the
 * switch, chart and table its two options, and time heads the column of
 * times in the table.
 */
export type TimeSeriesViewLabels = {
  readonly label: string;
  readonly chart: string;
  readonly table: string;
  readonly time: string;
};

const SLOTS: readonly PlotColorRole[] = [
  "series1",
  "series2",
  "series3",
  "series4",
  "series5",
  "series6",
  "series7",
  "series8",
];

/**
 * Values over time as lines or stacked areas, under a title, label, with
 * the name of the values, axisLabel, above the value axis. times are
 * Unix seconds, shown in timeZone; null leaves a gap. The value axis is
 * linear from zero unless scale is log, and its ticks carry the unit. A
 * threshold, such as a limit, is a dashed line with its label and value.
 * With highlightedId, that series is drawn in its colour on top and all
 * others muted, in the legend too.
 *
 * A line follows the pointer across every chart with the same syncKey,
 * with a readout of the values at that time; the chart also takes the
 * focus and steps through the times with the arrow keys. onHover
 * receives the time at the line, or null, such as to show the values in
 * a list beside the chart. Two or more series get a legend below the
 * chart, unless hasLegend is false because a list beside it names them.
 *
 * A switch shows the same values as a table instead, so they can be read
 * without a pointer and by assistive technology.
 */
export function OrgTimeSeriesChart(props: {
  label: string;
  axisLabel: string;
  times: readonly number[];
  series: readonly TimeSeries[];
  kind: PlotKindRole;
  unit: PlotUnitRole;
  scale?: PlotScaleRole;
  timeZone: string;
  threshold?: PlotThreshold;
  highlightedId?: string;
  syncKey?: string;
  onHover?: (time: number | null) => void;
  hasLegend?: boolean;
  views: TimeSeriesViewLabels;
}): ReactElement {
  const [view, setView] = useState<"chart" | "table">("chart");
  const format = usePlotFormat(props.unit, props.timeZone);
  const series = props.series.map((entry, index) => ({
    ...entry,
    color: entry.color ?? SLOTS[index % SLOTS.length] ?? "series1",
  }));
  const shape = props.kind === "line" ? "line" : "area";
  return (
    <div className={chart}>
      <div className={header}>
        <AtomText text={props.label} font="label" element="h3" />
        <AtomToggleGroup
          label={props.views.label}
          options={[
            { id: "chart", label: props.views.chart, glyph: glyphs.chart },
            { id: "table", label: props.views.table, glyph: glyphs.table },
          ]}
          selectedId={view}
          onChange={(id) => setView(id === "table" ? "table" : "chart")}
        />
      </div>
      <AtomText text={props.axisLabel} font="body-small" color="muted" />
      {view === "chart" ? (
        <>
          <AtomPlot
            label={props.label}
            times={props.times}
            series={series}
            kind={props.kind}
            unit={props.unit}
            scale={props.scale ?? "linear"}
            timeZone={props.timeZone}
            threshold={props.threshold}
            highlightedId={props.highlightedId}
            syncKey={props.syncKey}
            onHover={props.onHover}
          />
          {series.length >= 2 && props.hasLegend !== false && (
            <ul className={legend}>
              {series.map((entry) => (
                <li key={entry.id} className={legendEntry}>
                  <AtomSwatch
                    color={
                      props.highlightedId === undefined ||
                      props.highlightedId === entry.id
                        ? entry.color
                        : "muted"
                    }
                    shape={shape}
                  />
                  <AtomText text={entry.label} font="body-small" />
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <div className={table}>
          <AtomTable
            label={props.label}
            columns={[
              { id: "time", label: props.views.time },
              ...series.map((entry) => ({
                id: entry.id,
                label: entry.label,
                align: "end" as const,
              })),
              ...(props.threshold === undefined
                ? []
                : [
                    {
                      id: "threshold",
                      label: props.threshold.label,
                      align: "end" as const,
                    },
                  ]),
            ]}
            rows={props.times.map((time, index) => ({
              id: String(time),
              cells: [
                format.time(time),
                ...series.map((entry) =>
                  format.value(entry.values[index] ?? null),
                ),
                ...(props.threshold === undefined
                  ? []
                  : [format.value(props.threshold.value)]),
              ],
            }))}
          />
        </div>
      )}
    </div>
  );
}
