import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type HealthPanels,
  type HealthSeries,
  type HealthState,
  HealthView,
} from "./health-view";

// Two days of hours from 2026-12-16 00:00 UTC with values from a seeded
// generator, so every run draws the same page.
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

function wave(seed: number, base: number): number[] {
  const next = random(seed);
  return times.map((_, hour) => {
    const day = Math.sin(((hour % 24) / 24) * 2 * Math.PI - Math.PI / 2);
    return Math.max(
      0,
      Math.round(base * (1 + 0.6 * day + 0.3 * (next() - 0.5))),
    );
  });
}

const OPERATIONS = [
  "page",
  "v1/system.health.get",
  "api:health",
  "content:files",
  "v1/system.mail.get",
  "feed",
] as const;

const SLOTS = [
  "series1",
  "series2",
  "series3",
  "series4",
  "series5",
  "series6",
] as const;

const requests: HealthSeries[] = OPERATIONS.map((key, at) => ({
  id: key,
  name: { kind: "operation", key },
  color: SLOTS[at] ?? "series1",
  values: wave(at + 1, 120 / (at + 1)),
}));
requests.push({
  id: "other",
  name: { kind: "other" },
  color: "other",
  values: wave(20, 12),
});

const p95: HealthSeries[] = OPERATIONS.map((key, at) => {
  const values: (number | null)[] = wave(at + 30, 60 * (at + 1));
  // The night hours have fewer than 5 requests: a gap.
  for (const hour of [2, 3, 4, 26, 27]) {
    values[hour] = null;
  }
  return {
    id: key,
    name: { kind: "operation", key },
    color: SLOTS[at] ?? "series1",
    values,
  };
});

const sum = (values: readonly (number | null)[]): number =>
  values.reduce<number>((total, value) => total + (value ?? 0), 0);

const statuses: HealthSeries[] = [
  {
    id: "s2xx",
    name: { kind: "status", statusClass: "s2xx" },
    color: "series1",
    values: wave(40, 220),
  },
  {
    id: "s3xx",
    name: { kind: "status", statusClass: "s3xx" },
    color: "series2",
    values: wave(41, 20),
  },
  {
    id: "s4xx",
    name: { kind: "status", statusClass: "s4xx" },
    color: "series3",
    values: wave(42, 8),
  },
  {
    id: "s5xx",
    name: { kind: "status", statusClass: "s5xx" },
    color: "failed",
    values: wave(43, 1),
  },
];

const heatmap = times.map((_, hour) => {
  const next = random(hour + 100);
  return [30, 80, 60, 40, 20, 12, 6, 3, 1, 0].map((count) =>
    Math.round(count * (0.5 + next())),
  );
});

const panels: HealthPanels = {
  times,
  hover: { kind: "none" },
  figures: {
    failedCheckHours: { kind: "measured", hours: 3, judgement: "failed" },
    searchP95: {
      kind: "measured",
      p95Ms: 182,
      budget: { kind: "set", value: 300 },
      judgement: "passed",
    },
    serverErrors: { kind: "measured", percent: 0.42, judgement: "passed" },
    peakParallel: {
      kind: "measured",
      peak: 5,
      limit: { kind: "set", value: 4 },
      judgement: "failed",
    },
  },
  checks: [
    {
      id: "serverErrors",
      name: { kind: "serverErrors" },
      runs: [
        { from: START, to: START + 30 * 3600, state: "passed" },
        { from: START + 30 * 3600, to: START + 31 * 3600, state: "failed" },
        { from: START + 31 * 3600, to: START + 48 * 3600, state: "passed" },
      ],
    },
    {
      id: "budget:v1/omnisearch.query",
      name: {
        kind: "budget",
        operation: "api:health",
        budget: { kind: "set", value: 300 },
      },
      runs: [
        { from: START + 6 * 3600, to: START + 48 * 3600, state: "passed" },
      ],
    },
    {
      id: "workerLimit",
      name: { kind: "workerLimit", limit: { kind: "set", value: 4 } },
      runs: [
        { from: START, to: START + 18 * 3600, state: "passed" },
        { from: START + 18 * 3600, to: START + 20 * 3600, state: "failed" },
        { from: START + 20 * 3600, to: START + 47 * 3600, state: "passed" },
      ],
    },
  ],
  heatmap,
  bucketBoundsMs: [25, 50, 100, 200, 300, 500, 1000, 2000, 5000],
  byOperation: {
    series: requests,
    list: requests.map((series) => ({
      id: series.id,
      name: series.name,
      color: series.color,
      value: { kind: "value", value: sum(series.values) },
    })),
    selected: { kind: "none" },
    highlight: { kind: "none" },
  },
  byStatus: {
    series: statuses,
    list: statuses.map((series) => ({
      id: series.id,
      name: series.name,
      color: series.color,
      value: { kind: "value", value: sum(series.values) },
    })),
    selected: { kind: "none" },
    highlight: { kind: "none" },
  },
  p95: {
    series: p95,
    list: p95.map((series, at) => ({
      id: series.id,
      name: series.name,
      color: series.color,
      value: { kind: "value", value: 80 * (at + 1) },
    })),
    selected: { kind: "series", id: "api:health" },
    budget: { kind: "set", value: 300 },
  },
  parallel: {
    series: [
      {
        id: "average",
        name: { kind: "average" },
        color: "series1",
        values: wave(50, 100).map((value) => value / 100),
      },
      {
        id: "peak",
        name: { kind: "peak" },
        color: "series2",
        values: wave(51, 3),
      },
    ],
    limit: { kind: "set", value: 4 },
  },
  operations: OPERATIONS.map((key, at) => ({
    key,
    requests: Math.round(4000 / (at + 1)),
    databaseAvgMs: 12 * (at + 1),
    phpAvgMs: 30 * (at + 1),
    queriesAvg: 3.5 * (at + 1),
    p50Ms: 40 * (at + 1),
    p95Ms: 80 * (at + 1),
    maxMs: 400 * (at + 1),
  })),
  slowest: {
    kind: "loaded",
    rows: [
      {
        id: "0",
        time: new Date("2026-12-17T10:14:00Z"),
        operation: "api:health",
        durationMs: 1840,
        databaseMs: 1210,
        queries: 14,
        status: 200,
        correlation: { kind: "log", id: "9f3c2a714b8e4d2aa6f01c5e7b2d9a40" },
      },
      {
        id: "1",
        time: new Date("2026-12-16T19:02:00Z"),
        operation: "page",
        durationMs: 1320,
        databaseMs: 220,
        queries: 6,
        status: 500,
        correlation: { kind: "log", id: "0b1c2a714b8e4d2aa6f01c5e7b2d9a41" },
      },
    ],
  },
};

const loaded: HealthState = {
  range: "7d",
  timeZone: "Europe/Berlin",
  content: { kind: "loaded", panels },
  workerLimit: { kind: "closed" },
  toast: { kind: "none" },
};

const meta = preview.meta({
  title: "Features/System/Health",
  component: HealthView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onRangeChange: fn(),
    onRefresh: fn(),
    onRetry: fn(),
    onHover: fn(),
    onOperationHighlight: fn(),
    onOperationHover: fn(),
    onStatusHighlight: fn(),
    onStatusHover: fn(),
    onP95Select: fn(),
    onWorkerLimitOpen: fn(),
    onWorkerLimitClose: fn(),
    onWorkerLimitChange: fn(),
    onWorkerLimitSave: fn(),
    logHref: (correlation: string) =>
      `/app/manage/log?correlation=${correlation}`,
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Systemzustand" }),
    ).toHaveLength(2);
    await expect(canvas.getAllByText("182 ms")).toHaveLength(2);
    const [link] = canvas.getAllByRole("link", { name: "Im Protokoll" });
    await expect(link).toHaveAttribute(
      "href",
      "/app/manage/log?correlation=9f3c2a714b8e4d2aa6f01c5e7b2d9a40",
    );
    const [operation] = canvas.getAllByRole("button", { name: /^page/ });
    if (operation === undefined) {
      throw new Error("The operation page is missing from the lists.");
    }
    await userEvent.click(operation);
    await expect(args.onOperationHover).toHaveBeenCalledWith("page");
    await expect(args.onOperationHighlight).toHaveBeenCalledWith("page");
    const [open] = canvas.getAllByRole("button", {
      name: "Worker-Limit festlegen",
    });
    if (open === undefined) {
      throw new Error("The action for the worker limit is missing.");
    }
    await userEvent.click(open);
    await expect(args.onWorkerLimitOpen).toHaveBeenCalled();
  },
});

export const WithoutPermissionToManage = meta.story({
  args: {
    state: {
      ...loaded,
      workerLimit: { kind: "hidden" },
      content: {
        kind: "loaded",
        panels: {
          ...panels,
          slowest: {
            kind: "loaded",
            rows:
              panels.slowest.kind === "loaded"
                ? panels.slowest.rows.map((row) => ({
                    ...row,
                    correlation: { kind: "none" as const },
                  }))
                : [],
          },
        },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Worker-Limit festlegen" }),
    ).toHaveLength(0);
    await expect(
      canvas.queryAllByRole("link", { name: "Im Protokoll" }),
    ).toHaveLength(0);
  },
});

export const WithoutData = meta.story({
  args: {
    state: {
      ...loaded,
      content: {
        kind: "loaded",
        panels: {
          ...panels,
          figures: {
            failedCheckHours: { kind: "none" },
            searchP95: { kind: "none" },
            serverErrors: { kind: "none" },
            peakParallel: { kind: "none" },
          },
          slowest: { kind: "empty" },
        },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Keine Daten")).toHaveLength(8);
  },
});

export const Empty = meta.story({
  args: { state: { ...loaded, content: { kind: "empty" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Noch keine Anfragen gemessen"),
    ).toHaveLength(2);
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, content: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: {
    state: { ...loaded, content: { kind: "failed", retry: "enabled" } },
  },
  play: async ({ args, canvas }) => {
    const [retry] = canvas.getAllByRole("button", {
      name: "Erneut versuchen",
    });
    if (retry === undefined) {
      throw new Error("The retry button is missing.");
    }
    await userEvent.click(retry);
    await expect(args.onRetry).toHaveBeenCalled();
  },
});

export const WorkerLimitRefused = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...loaded,
      workerLimit: {
        kind: "open",
        value: "100",
        error: "invalid",
        submit: "enabled",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [dialog] = await body.findAllByRole("dialog", {
      name: "Worker-Limit",
    });
    if (dialog === undefined) {
      throw new Error("The dialog of the worker limit is missing.");
    }
    await expect(
      within(dialog).getByText(
        "Gib eine Zahl von 1 bis 64 ein oder lass das Feld leer.",
      ),
    ).toBeVisible();
  },
});
