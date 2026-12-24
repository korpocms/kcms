import { type ReactElement, useState } from "react";
import { AtomPlot } from "../../atoms/plot/atom-plot.tsx";
import { bucketLabel, plotLevels } from "../../atoms/plot/plot-cells.ts";
import { usePlotFormat } from "../../atoms/plot/plot-format.ts";
import { AtomSwatch } from "../../atoms/swatch/atom-swatch.tsx";
import { AtomTable } from "../../atoms/table/atom-table.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomToggleGroup } from "../../atoms/toggle-group/atom-toggle-group.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import type { TimeSeriesViewLabels } from "../time-series-chart/org-time-series-chart.tsx";
import {
  chart,
  header,
  legend,
  legendEntries,
  legendEntry,
  table,
} from "./org-heatmap-chart.css.ts";

/**
 * How durations spread over time as a heatmap, under a title, label, with
 * the name of the buckets, axisLabel, above the value axis. times are
 * Unix seconds, shown in timeZone, each the start of a column as wide as
 * the distance of the times, such as an hour. bucketBoundsMs are the
 * upper bounds of all buckets but the last, ascending, in milliseconds:
 * nine bounds make ten buckets, the last holding everything above the
 * highest bound. counts hold one count per bucket for every time, such
 * as the requests of an hour that took that long.
 *
 * Each cell takes the step of the sequential colour ramp its count falls
 * in, and a legend below the chart gives the counts of each step, named
 * by countLabel; cells with zero stay empty. A line follows the pointer
 * across every chart with the same syncKey, and a readout gives the time,
 * the bucket, and the count of the cell under the pointer; the chart
 * also takes the focus and steps through the times with the left and
 * right keys and through the buckets with the up and down keys. onHover
 * receives the time at the line, or null.
 *
 * A switch shows the same counts as a table instead, a row per time and a
 * column per bucket, so they can be read without a pointer and by
 * assistive technology.
 */
export function OrgHeatmapChart(props: {
  label: string;
  axisLabel: string;
  times: readonly number[];
  bucketBoundsMs: readonly number[];
  counts: readonly (readonly number[])[];
  countLabel: string;
  timeZone: string;
  syncKey?: string;
  onHover?: (time: number | null) => void;
  views: TimeSeriesViewLabels;
}): ReactElement {
  const [view, setView] = useState<"chart" | "table">("chart");
  const format = usePlotFormat("milliseconds", props.timeZone);
  const countFormat = usePlotFormat("count", props.timeZone);
  const buckets = Array.from(
    { length: props.bucketBoundsMs.length + 1 },
    (_, bucket) => ({
      id: `bucket-${bucket}`,
      label: bucketLabel(props.bucketBoundsMs, bucket, format),
    }),
  );
  const levels = plotLevels(props.counts);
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
            kind="cells"
            times={props.times}
            bounds={props.bucketBoundsMs}
            counts={props.counts}
            unit="milliseconds"
            countLabel={props.countLabel}
            timeZone={props.timeZone}
            syncKey={props.syncKey}
            onHover={props.onHover}
          />
          {levels.length > 0 && (
            <div className={legend}>
              <AtomText
                text={props.countLabel}
                font="body-small"
                color="muted"
              />
              <ul className={legendEntries} aria-label={props.countLabel}>
                {levels.map((level) => (
                  <li key={level.color} className={legendEntry}>
                    <AtomSwatch color={level.color} shape="area" />
                    <AtomText
                      text={
                        level.from === level.to
                          ? countFormat.value(level.from)
                          : `${countFormat.value(level.from)} – ${countFormat.value(level.to)}`
                      }
                      font="body-small"
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <div className={table}>
          <AtomTable
            label={props.label}
            columns={[
              { id: "time", label: props.views.time },
              ...buckets.map((bucket) => ({
                id: bucket.id,
                label: bucket.label,
                align: "end" as const,
              })),
            ]}
            rows={props.times.map((time, index) => ({
              id: String(time),
              cells: [
                format.time(time),
                ...buckets.map((_, bucket) =>
                  countFormat.value(props.counts[index]?.[bucket] ?? 0),
                ),
              ],
            }))}
          />
        </div>
      )}
    </div>
  );
}
