import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { OrgTimeSeriesChart } from "./org-time-series-chart.tsx";

// Two days of hourly points from 2026-12-16 00:00 UTC, drawn from a
// seeded generator, so every run draws the same chart.
const START = 1_797_379_200;
const HOURS = 48;
const times = Array.from({ length: HOURS }, (_, hour) => START + hour * 3600);

function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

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

const views = {
  label: "Darstellung",
  chart: "Diagramm",
  table: "Tabelle",
  time: "Zeit",
};

const meta = {
  title: "Organisms/TimeSeriesChart",
  component: OrgTimeSeriesChart,
  args: {
    label: "Antwortzeit (p95)",
    axisLabel: "Millisekunden",
    times,
    timeZone: "Europe/Berlin",
    kind: "line",
    unit: "milliseconds",
    scale: "linear",
    views,
    onHover: fn(),
    series: [
      {
        id: "search",
        label: "Suche",
        values: wave(1, 180, { from: 20, length: 4 }),
      },
    ],
    threshold: { label: "Budget", value: 300 },
  },
} satisfies Meta<typeof OrgTimeSeriesChart>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SingleLine: Story = {
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Antwortzeit (p95)" }),
    ).toHaveLength(2);
    const [plot] = canvas.getAllByRole("img", { name: "Antwortzeit (p95)" });
    // The axes take their final width once the fonts have loaded.
    await document.fonts.ready;
    plot?.focus();
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(args.onHover).toHaveBeenLastCalledWith(START));
  },
};

export const HighlightedOnLogScale: Story = {
  args: {
    scale: "log",
    highlightedId: "upload",
    series: [
      { id: "search", label: "Suche", values: wave(2, 60) },
      {
        id: "upload",
        label: "Hochladen",
        values: wave(3, 1400, { from: 6, length: 6 }),
      },
      { id: "list", label: "Liste", values: wave(4, 220) },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Hochladen")).toHaveLength(2);
  },
};

export const StackedAreas: Story = {
  args: {
    label: "Anfragen nach Statusklasse",
    axisLabel: "Anfragen pro Stunde",
    kind: "stacked-area",
    unit: "count",
    threshold: undefined,
    series: [
      { id: "2xx", label: "2xx", values: wave(5, 400) },
      { id: "3xx", label: "3xx", values: wave(6, 40) },
      { id: "4xx", label: "4xx", values: wave(7, 25) },
      {
        id: "5xx",
        label: "5xx",
        values: wave(8, 4),
        color: "failed",
      },
    ],
  },
};

export const WithoutLegend: Story = {
  args: {
    ...StackedAreas.args,
    hasLegend: false,
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("listitem")).toHaveLength(0);
  },
};

export const Percent: Story = {
  args: {
    label: "Anteil der Serverfehler",
    axisLabel: "Anteil",
    unit: "percent",
    threshold: { label: "Grenze", value: 1 },
    series: [{ id: "errors", label: "5xx", values: wave(9, 1) }],
  },
};

export const Table: Story = {
  args: {
    series: [
      { id: "search", label: "Suche", values: wave(1, 180).slice(0, 3) },
      { id: "list", label: "Liste", values: wave(4, 90).slice(0, 3) },
    ],
    times: times.slice(0, 3),
  },
  play: async ({ canvas }) => {
    const [toTable] = canvas.getAllByRole("radio", { name: "Tabelle" });
    if (toTable === undefined) {
      throw new Error("The switch to the table is missing.");
    }
    await userEvent.click(toTable);
    const table = await canvas.findByRole("grid", {
      name: "Antwortzeit (p95)",
    });
    await expect(table).toBeVisible();
    await expect(
      canvas.getAllByRole("columnheader", { name: "Budget" }),
    ).toHaveLength(1);
  },
};
