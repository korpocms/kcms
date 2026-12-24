import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import type { PlotColorRole } from "../../atoms/plot/roles/plot-color-role.ts";
import { AtomTable } from "../../atoms/table/atom-table.tsx";
import { OrgSeriesList } from "../series-list/org-series-list.tsx";
import { OrgTimeSeriesChart } from "../time-series-chart/org-time-series-chart.tsx";
import { OrgDashboard } from "./org-dashboard.tsx";

// One day of hourly points from 2026-12-16 00:00 UTC with fixed values,
// so every run draws the same chart.
const START = 1_797_379_200;
const times = Array.from({ length: 24 }, (_, hour) => START + hour * 3600);
const day = (base: number): number[] =>
  times.map((_, hour) =>
    Math.round(base * (1 + 0.5 * Math.sin((hour / 24) * 2 * Math.PI))),
  );

const views = {
  label: "Darstellung",
  chart: "Diagramm",
  table: "Tabelle",
  time: "Zeit",
};

const chart = (
  <OrgTimeSeriesChart
    label="Anfragen nach Operation"
    axisLabel="Anfragen pro Stunde"
    times={times}
    timeZone="Europe/Berlin"
    kind="stacked-area"
    unit="count"
    hasLegend={false}
    views={views}
    series={[
      { id: "search", label: "Suche", values: day(120), color: "series1" },
      { id: "list", label: "Liste", values: day(80), color: "series2" },
      { id: "other", label: "Andere", values: day(20), color: "other" },
    ]}
  />
);

const list = (
  <OrgSeriesList
    label="Anfragen im Zeitraum"
    shape="area"
    onSelect={fn()}
    items={[
      { id: "search", label: "Suche", value: "2.880", color: "series1" },
      { id: "list", label: "Liste", value: "1.920", color: "series2" },
      { id: "other", label: "Andere", value: "480", color: "other" },
    ]}
  />
);

const slots: readonly PlotColorRole[] = [
  "series1",
  "series2",
  "series3",
  "series4",
  "series5",
  "series6",
  "series7",
  "series8",
];

// More series than fit beside the chart, so the aside scrolls.
const longList = (
  <OrgSeriesList
    label="Operationen im Zeitraum"
    shape="area"
    onSelect={fn()}
    items={Array.from({ length: 24 }, (_, index) => ({
      id: `operation-${index}`,
      label: `Operation ${index + 1}`,
      value: String(2400 - index * 100),
      color: slots[index % slots.length] ?? "other",
    }))}
  />
);

const meta = {
  title: "Organisms/Dashboard",
  component: OrgDashboard,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    figuresTitle: "Kennzahlen",
    panelsTitle: "Verlauf",
    figures: [
      {
        id: "failed",
        label: "Fehlgeschlagene Prüfstunden",
        value: "2",
        status: "failed",
        statusLabel: "Prüfungen fehlgeschlagen",
      },
      {
        id: "search",
        label: "Suche, p95",
        value: "182 ms",
        comparison: "Budget 300 ms",
        status: "passed",
        statusLabel: "Im Budget",
      },
      {
        id: "peak",
        label: "Parallele Anfragen, Spitze",
        value: "3",
        comparison: "Kein Grenzwert gesetzt",
        status: "none",
        statusLabel: "Nicht geprüft",
      },
    ],
    panels: [
      { id: "requests", content: chart, aside: list },
      {
        id: "slowest",
        title: "Langsamste Anfragen",
        content: (
          <AtomTable
            label="Langsamste Anfragen"
            columns={[
              { id: "operation", label: "Operation" },
              { id: "duration", label: "Dauer", align: "end" },
            ]}
            rows={[{ id: "1", cells: ["Suche", "1.204 ms"] }]}
          />
        ),
      },
    ],
  },
} satisfies Meta<typeof OrgDashboard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const FiguresAndPanels: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("list", { name: "Kennzahlen" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("heading", { name: "Langsamste Anfragen" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("list", { name: "Anfragen im Zeitraum" }),
    ).toHaveLength(2);
  },
};

export const PanelsOnly: Story = {
  args: { figures: [] },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("list", { name: "Kennzahlen" }),
    ).toHaveLength(0);
  },
};

export const LongList: Story = {
  args: {
    figures: [],
    panels: [{ id: "requests", content: chart, aside: longList }],
  },
  play: async ({ canvas }) => {
    for (const list of canvas.getAllByRole("list", {
      name: "Operationen im Zeitraum",
    })) {
      const aside = list.parentElement;
      const content = aside?.previousElementSibling;
      if (aside == null || content == null) {
        throw new Error("The aside or its content is missing.");
      }
      await expect(aside.scrollHeight).toBeGreaterThan(aside.clientHeight);
      // Beside the content, the aside is as tall as the content.
      const asideBox = aside.getBoundingClientRect();
      const contentBox = content.getBoundingClientRect();
      if (asideBox.top === contentBox.top) {
        await expect(asideBox.height).toBeCloseTo(contentBox.height, 0);
      }
    }
  },
};
