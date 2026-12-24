import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { OrgStateTimeline } from "../state-timeline/org-state-timeline.tsx";
import { OrgTimeSeriesChart } from "../time-series-chart/org-time-series-chart.tsx";
import { OrgHeatmapChart } from "./org-heatmap-chart.tsx";

// Two days of hours from 2026-12-16 00:00 UTC, drawn from a seeded
// generator, so every run draws the same chart.
const START = 1_797_379_200;
const HOURS = 48;
const HOUR = 3600;
const times = Array.from({ length: HOURS }, (_, hour) => START + hour * HOUR);
const BOUNDS = [25, 50, 100, 200, 300, 500, 1000, 2000, 5000];

function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

// The requests of every hour spread over the ten buckets around a usual
// duration, with a slow stretch where most requests take longer, and
// hours without requests.
function heat(
  seed: number,
  slow: { from: number; length: number },
  idle: { from: number; length: number },
): number[][] {
  const next = random(seed);
  return times.map((_, hour) => {
    if (hour >= idle.from && hour < idle.from + idle.length) {
      return BOUNDS.concat(0).map(() => 0);
    }
    const day = Math.sin(((hour % 24) / 24) * 2 * Math.PI - Math.PI / 2);
    const total = Math.round(400 * (1 + 0.8 * day) + 40 * next());
    const isSlow = hour >= slow.from && hour < slow.from + slow.length;
    const center = isSlow ? 6 : 2 + next();
    const weights = BOUNDS.concat(0).map((_, bucket) =>
      Math.exp(-((bucket - center) ** 2) / 1.5),
    );
    const sum = weights.reduce((a, b) => a + b, 0);
    return weights.map((weight) => Math.round((total * weight) / sum));
  });
}

const counts = heat(1, { from: 30, length: 4 }, { from: 3, length: 2 });

const views = {
  label: "Darstellung",
  chart: "Diagramm",
  table: "Tabelle",
  time: "Zeit",
};

const meta = {
  title: "Organisms/HeatmapChart",
  component: OrgHeatmapChart,
  args: {
    label: "Antwortzeiten aller Anfragen",
    axisLabel: "Dauer",
    countLabel: "Anfragen",
    times,
    bucketBoundsMs: BOUNDS,
    counts,
    timeZone: "Europe/Berlin",
    views,
    onHover: fn(),
  },
} satisfies Meta<typeof OrgHeatmapChart>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Heatmap: Story = {
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("list", { name: "Anfragen" }),
    ).toHaveLength(2);
    const [plot] = canvas.getAllByRole("img", {
      name: "Antwortzeiten aller Anfragen",
    });
    // The axes take their final width once the fonts have loaded.
    await document.fonts.ready;
    plot?.focus();
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(args.onHover).toHaveBeenLastCalledWith(START));
    // The cursor starts on the bucket with the most requests of the
    // hour; the up key moves it to the bucket above.
    const first = counts[0] ?? [];
    const above = first.indexOf(Math.max(...first)) + 1;
    await userEvent.keyboard("{ArrowUp}");
    await expect(
      canvas.getByText(
        new RegExp(`^${BOUNDS[above - 1]}\\sms – ${BOUNDS[above]}\\sms$`),
      ),
    ).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(args.onHover).toHaveBeenLastCalledWith(null));
  },
};

export const FewCounts: Story = {
  args: {
    counts: times.map((_, hour) =>
      BOUNDS.concat(0).map((_, bucket) =>
        bucket === hour % 10 ? (hour % 3) + 1 : 0,
      ),
    ),
  },
  play: async ({ canvas }) => {
    const [legend] = canvas.getAllByRole("list", { name: "Anfragen" });
    await expect(legend?.querySelectorAll("li")).toHaveLength(3);
  },
};

export const Table: Story = {
  args: {
    times: times.slice(0, 3),
    counts: counts.slice(0, 3),
  },
  play: async ({ canvas }) => {
    const [toTable] = canvas.getAllByRole("radio", { name: "Tabelle" });
    if (toTable === undefined) {
      throw new Error("The switch to the table is missing.");
    }
    await userEvent.click(toTable);
    const table = await canvas.findByRole("grid", {
      name: "Antwortzeiten aller Anfragen",
    });
    await expect(table).toBeVisible();
    await expect(
      canvas.getAllByRole("columnheader", { name: /^> 5\ss$/ }),
    ).toHaveLength(1);
  },
};

const checkRows = [
  {
    id: "serverErrors",
    label: "Serverfehler",
    runs: [
      { from: START, to: START + 3 * HOUR, state: "passed" as const },
      {
        from: START + 5 * HOUR,
        to: START + 31 * HOUR,
        state: "passed" as const,
      },
      {
        from: START + 31 * HOUR,
        to: START + 33 * HOUR,
        state: "failed" as const,
      },
      {
        from: START + 33 * HOUR,
        to: START + HOURS * HOUR,
        state: "passed" as const,
      },
    ],
  },
  {
    id: "budget",
    label: "Budget Suche",
    runs: [
      { from: START, to: START + 3 * HOUR, state: "passed" as const },
      {
        from: START + 5 * HOUR,
        to: START + 30 * HOUR,
        state: "passed" as const,
      },
      {
        from: START + 30 * HOUR,
        to: START + 34 * HOUR,
        state: "failed" as const,
      },
      {
        from: START + 34 * HOUR,
        to: START + HOURS * HOUR,
        state: "passed" as const,
      },
    ],
  },
];

// A time series chart, the heatmap, and a state timeline with the same
// syncKey: the line of the cursor moves across all three.
export const SharedCursor: Story = {
  render: (args) => (
    <div>
      <OrgTimeSeriesChart
        label="Antwortzeit Suche (p95)"
        axisLabel="Millisekunden"
        kind="line"
        unit="milliseconds"
        times={times}
        timeZone={args.timeZone}
        series={[
          {
            id: "search",
            label: "Suche",
            // A stand-in for the 95th percentile: the bound of the
            // busiest bucket of the hour, none for hours without requests.
            values: counts.map((column) =>
              column.every((count) => count === 0)
                ? null
                : (BOUNDS[column.indexOf(Math.max(...column))] ?? null),
            ),
          },
        ]}
        threshold={{ label: "Budget", value: 300 }}
        syncKey="shared-cursor"
        views={views}
      />
      <OrgHeatmapChart {...args} syncKey="shared-cursor" />
      <OrgStateTimeline
        label="Prüfungen"
        times={times}
        rows={checkRows}
        states={{
          passed: "Bestanden",
          failed: "Fehlgeschlagen",
          none: "Keine Daten",
        }}
        timeZone={args.timeZone}
        syncKey="shared-cursor"
        views={{
          label: "Darstellung",
          chart: "Diagramm",
          table: "Tabelle",
          row: "Prüfung",
          from: "Von",
          to: "Bis",
          state: "Zustand",
        }}
      />
    </div>
  ),
  play: async ({ args, canvas }) => {
    const [line] = canvas.getAllByRole("img", {
      name: "Antwortzeit Suche (p95)",
    });
    await document.fonts.ready;
    line?.focus();
    await userEvent.keyboard("{End}");
    // The heatmap follows the line chart's cursor to the same hour.
    await waitFor(() =>
      expect(args.onHover).toHaveBeenLastCalledWith(times[HOURS - 1]),
    );
    await userEvent.keyboard("{Escape}");
  },
};
