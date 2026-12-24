import { type ReactElement, useState } from "react";
import { AtomPlot, type PlotStateLabels } from "../../atoms/plot/atom-plot.tsx";
import type { PlotStateRow } from "../../atoms/plot/plot.ts";
import { usePlotFormat } from "../../atoms/plot/plot-format.ts";
import type { PlotStateRole } from "../../atoms/plot/roles/plot-state-role.ts";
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
} from "./org-state-timeline.css.ts";

/**
 * A stretch of time with one state: from its start to its end, both Unix
 * seconds, the end not included.
 */
export type StateTimelineRun = {
  readonly from: number;
  readonly to: number;
  readonly state: PlotStateRole;
};

/**
 * A row of a state timeline, such as a check: its name and the stretches
 * of time it had a state.
 */
export type StateTimelineRow = {
  readonly id: string;
  readonly label: string;
  readonly runs: readonly StateTimelineRun[];
};

/**
 * The texts of the switch between chart and table: label names the
 * switch, chart and table its two options; row, from, to, and state head
 * the columns of the table.
 */
export type StateTimelineViewLabels = {
  readonly label: string;
  readonly chart: string;
  readonly table: string;
  readonly row: string;
  readonly from: string;
  readonly to: string;
  readonly state: string;
};

/**
 * The states of things over time, such as whether checks passed or
 * failed each hour, under a title, label: a row per thing with a bar for
 * each stretch it passed or failed. times are the starts of the columns,
 * Unix seconds shown in timeZone, such as every hour of the range; a
 * column without a stretch shows only the row's track and reads as the
 * none of states. A failed stretch is hatched as well as coloured, and
 * the legend below the chart names the states with the same marks, so
 * the states never rest on colour alone.
 *
 * A line follows the pointer across every chart with the same syncKey,
 * and a readout gives the state of every row at that time in words; the
 * chart also takes the focus and steps through the times with the arrow
 * keys. onHover receives the time at the line, or null.
 *
 * A switch shows the stretches as a table instead, a row per stretch, so
 * they can be read without a pointer and by assistive technology.
 */
export function OrgStateTimeline(props: {
  label: string;
  times: readonly number[];
  rows: readonly StateTimelineRow[];
  states: PlotStateLabels;
  timeZone: string;
  syncKey?: string;
  onHover?: (time: number | null) => void;
  views: StateTimelineViewLabels;
}): ReactElement {
  const [view, setView] = useState<"chart" | "table">("chart");
  const format = usePlotFormat("count", props.timeZone);
  const rows: readonly PlotStateRow[] = props.rows.map((row) => ({
    id: row.id,
    label: row.label,
    states: props.times.map(
      (time) =>
        row.runs.find((run) => run.from <= time && time < run.to)?.state ??
        null,
    ),
  }));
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
      {view === "chart" ? (
        <>
          <AtomPlot
            label={props.label}
            kind="states"
            times={props.times}
            rows={rows}
            stateLabels={props.states}
            timeZone={props.timeZone}
            syncKey={props.syncKey}
            onHover={props.onHover}
          />
          <ul className={legend}>
            <li className={legendEntry}>
              <AtomSwatch color="passed" shape="area" />
              <AtomText text={props.states.passed} font="body-small" />
            </li>
            <li className={legendEntry}>
              <AtomSwatch color="failed" shape="area" pattern="hatched" />
              <AtomText text={props.states.failed} font="body-small" />
            </li>
            <li className={legendEntry}>
              <AtomSwatch color="muted" shape="line" />
              <AtomText text={props.states.none} font="body-small" />
            </li>
          </ul>
        </>
      ) : (
        <div className={table}>
          <AtomTable
            label={props.label}
            columns={[
              { id: "row", label: props.views.row },
              { id: "from", label: props.views.from },
              { id: "to", label: props.views.to },
              { id: "state", label: props.views.state },
            ]}
            rows={props.rows.flatMap((row) =>
              [...row.runs]
                .sort((a, b) => a.from - b.from)
                .map((run) => ({
                  id: `${row.id}-${run.from}`,
                  cells: [
                    row.label,
                    format.time(run.from),
                    format.time(run.to),
                    props.states[run.state],
                  ],
                })),
            )}
          />
        </div>
      )}
    </div>
  );
}
