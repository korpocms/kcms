import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import type { ReactElement } from "react";
import { AtomPlot, type AtomPlotSeriesProps } from "./atom-plot.tsx";
import type { PlotColorRole } from "./roles/plot-color-role.ts";

// Three days of hourly points from 2026-12-16 00:00 UTC, drawn from a
// seeded generator, so every run draws the same plot.
const START = 1_797_379_200;
const HOURS = 72;
const times = Array.from({ length: HOURS }, (_, hour) => START + hour * 3600);

function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

// A daily wave around base, with noise, and gaps from gapFrom on for
// gapLength hours.
function wave(
  seed: number,
  base: number,
  gap?: { from: number; length: number },
): (number | null)[] {
  const next = random(seed);
  return times.map((_, hour) => {
    if (gap !== undefined && hour >= gap.from && hour < gap.from + gap.length) {
      return null;
    }
    const day = Math.sin(((hour % 24) / 24) * 2 * Math.PI - Math.PI / 2);
    return Math.round(base * (1 + 0.5 * day + 0.3 * (next() - 0.5)));
  });
}

const operations: readonly {
  id: string;
  label: string;
  color: PlotColorRole;
}[] = [
  { id: "search", label: "Suche", color: "series1" },
  { id: "list", label: "Liste", color: "series2" },
  { id: "detail", label: "Detail", color: "series3" },
  { id: "save", label: "Speichern", color: "series4" },
  { id: "upload", label: "Hochladen", color: "series5" },
  { id: "login", label: "Anmelden", color: "series6" },
  { id: "export", label: "Export", color: "series7" },
  { id: "import", label: "Import", color: "series8" },
  { id: "other", label: "Andere", color: "other" },
];

// The plot of time series; the stories of the other kinds render their
// own plot.
const SeriesPlot: (props: AtomPlotSeriesProps) => ReactElement = AtomPlot;

const meta = {
  title: "Atoms/Plot",
  component: SeriesPlot,
  args: {
    label: "Antwortzeiten",
    times,
    timeZone: "Europe/Berlin",
    kind: "line",
    unit: "milliseconds",
    scale: "linear",
    onHover: fn(),
    series: [
      {
        id: "search",
        label: "Suche",
        values: wave(1, 180, { from: 30, length: 5 }),
        color: "series1",
      },
      { id: "list", label: "Liste", values: wave(2, 90), color: "series2" },
    ],
    threshold: { label: "Budget", value: 300 },
  },
} satisfies Meta<typeof SeriesPlot>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Lines: Story = {
  play: async ({ args, canvas }) => {
    const [plot] = canvas.getAllByRole("img", { name: "Antwortzeiten" });
    await expect(plot).toBeDefined();
    // The axes take their final width once the fonts have loaded.
    await document.fonts.ready;
    plot?.focus();
    await userEvent.keyboard("{End}");
    await waitFor(() =>
      expect(args.onHover).toHaveBeenLastCalledWith(times[HOURS - 1]),
    );
    await expect(canvas.getByText("Budget")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(args.onHover).toHaveBeenLastCalledWith(null));
  },
};

export const StackedAreas: Story = {
  args: {
    label: "Anfragen",
    kind: "stacked-area",
    unit: "count",
    threshold: undefined,
    series: operations.map((operation, index) => ({
      ...operation,
      values: wave(10 + index, 40 - index * 3),
    })),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("img", { name: "Anfragen" })).toHaveLength(
      2,
    );
  },
};

export const LogScale: Story = {
  args: {
    scale: "log",
    highlightedId: "upload",
    series: [
      { id: "search", label: "Suche", values: wave(3, 60), color: "series1" },
      {
        id: "upload",
        label: "Hochladen",
        values: wave(4, 1400, { from: 10, length: 8 }),
        color: "series5",
      },
      { id: "list", label: "Liste", values: wave(5, 220), color: "series2" },
    ],
  },
  play: async ({ args, canvas }) => {
    const [plot] = canvas.getAllByRole("img", { name: "Antwortzeiten" });
    // The axes take their final width once the fonts have loaded.
    await document.fonts.ready;
    plot?.focus();
    await userEvent.keyboard("{Home}{ArrowRight}");
    await waitFor(() =>
      expect(args.onHover).toHaveBeenLastCalledWith(times[1]),
    );
  },
};

export const Percent: Story = {
  args: {
    label: "Anteil",
    unit: "percent",
    threshold: { label: "Grenze", value: 1 },
    series: [
      {
        id: "passed",
        label: "Bestanden",
        values: wave(6, 1).map((value) => (value === null ? null : value / 2)),
        color: "passed",
      },
      {
        id: "failed",
        label: "Fehlgeschlagen",
        values: wave(7, 2),
        color: "failed",
      },
      { id: "muted", label: "Vorher", values: wave(8, 1), color: "muted" },
    ],
  },
};

export const Empty: Story = {
  args: {
    series: [
      {
        id: "search",
        label: "Suche",
        values: times.map(() => null),
        color: "series1",
      },
    ],
    threshold: undefined,
  },
};

// A heatmap of three days: the requests of each hour over ten buckets,
// most of them in the third and fourth bucket.
const bounds = [25, 50, 100, 200, 300, 500, 1000, 2000, 5000];
const cells = times.map((_, hour) => {
  const next = random(100 + hour);
  const total = wave(20, 300)[hour] ?? 0;
  return bounds.concat(0).map((_, bucket) => {
    const weight = Math.exp(-((bucket - 2.5 - next()) ** 2) / 1.5);
    return Math.round(total * weight * 0.4);
  });
});

export const Cells: Story = {
  render: (args) => (
    <AtomPlot
      label="Antwortzeiten"
      kind="cells"
      times={args.times}
      bounds={bounds}
      counts={cells}
      unit="milliseconds"
      countLabel="Anfragen"
      timeZone={args.timeZone}
      onHover={args.onHover}
    />
  ),
  play: async ({ args, canvas }) => {
    const [plot] = canvas.getAllByRole("img", { name: "Antwortzeiten" });
    await document.fonts.ready;
    plot?.focus();
    await userEvent.keyboard("{End}{ArrowDown}");
    await waitFor(() =>
      expect(args.onHover).toHaveBeenLastCalledWith(times[HOURS - 1]),
    );
    await expect(canvas.getByText("Anfragen")).toBeVisible();
  },
};

export const States: Story = {
  render: (args) => (
    <AtomPlot
      label="Prüfungen"
      kind="states"
      times={args.times}
      rows={[
        {
          id: "errors",
          label: "Serverfehler",
          states: times.map((_, hour) =>
            hour < 4 ? null : hour >= 40 && hour < 44 ? "failed" : "passed",
          ),
        },
        {
          id: "budget",
          label: "Budget",
          states: times.map((_, hour) =>
            hour < 4 ? null : hour % 17 === 0 ? "failed" : "passed",
          ),
        },
      ]}
      stateLabels={{
        passed: "Bestanden",
        failed: "Fehlgeschlagen",
        none: "Keine Daten",
      }}
      timeZone={args.timeZone}
      onHover={args.onHover}
    />
  ),
  play: async ({ args, canvas }) => {
    const [plot] = canvas.getAllByRole("img", { name: "Prüfungen" });
    await document.fonts.ready;
    plot?.focus();
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(args.onHover).toHaveBeenLastCalledWith(START));
    await expect(canvas.getAllByText("Keine Daten")).toHaveLength(2);
  },
};
