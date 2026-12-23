import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { OrgStateTimeline } from "./org-state-timeline.tsx";

// Two days of hours from 2026-12-16 00:00 UTC.
const START = 1_797_379_200;
const HOURS = 48;
const HOUR = 3600;
const times = Array.from({ length: HOURS }, (_, hour) => START + hour * HOUR);

function at(hour: number): number {
  return START + hour * HOUR;
}

const meta = {
  title: "Organisms/StateTimeline",
  component: OrgStateTimeline,
  args: {
    label: "Prüfungen",
    times,
    timeZone: "Europe/Berlin",
    states: {
      passed: "Bestanden",
      failed: "Fehlgeschlagen",
      none: "Keine Daten",
    },
    views: {
      label: "Darstellung",
      chart: "Diagramm",
      table: "Tabelle",
      row: "Prüfung",
      from: "Von",
      to: "Bis",
      state: "Zustand",
    },
    onHover: fn(),
    rows: [
      {
        id: "serverErrors",
        label: "Serverfehler",
        runs: [
          { from: at(0), to: at(3), state: "passed" },
          { from: at(5), to: at(31), state: "passed" },
          { from: at(31), to: at(33), state: "failed" },
          { from: at(33), to: at(48), state: "passed" },
        ],
      },
      {
        id: "workerLimit",
        label: "Parallele Anfragen",
        runs: [
          { from: at(0), to: at(3), state: "passed" },
          { from: at(5), to: at(20), state: "passed" },
          { from: at(20), to: at(21), state: "failed" },
          { from: at(21), to: at(48), state: "passed" },
        ],
      },
      {
        id: "budget-search",
        label: "Budget Suche",
        runs: [
          { from: at(0), to: at(3), state: "passed" },
          { from: at(5), to: at(30), state: "passed" },
          { from: at(30), to: at(34), state: "failed" },
          { from: at(34), to: at(48), state: "passed" },
        ],
      },
    ],
  },
} satisfies Meta<typeof OrgStateTimeline>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Checks: Story = {
  play: async ({ args, canvas }) => {
    const [plot] = canvas.getAllByRole("img", { name: "Prüfungen" });
    // The axes take their final width once the fonts have loaded.
    await document.fonts.ready;
    plot?.focus();
    await userEvent.keyboard("{Home}");
    for (let step = 0; step < 31; step += 1) {
      await userEvent.keyboard("{ArrowRight}");
    }
    await waitFor(() => expect(args.onHover).toHaveBeenLastCalledWith(at(31)));
    // The readout names the state of every row in words.
    await expect(canvas.getAllByText("Fehlgeschlagen")).toHaveLength(4);
    await userEvent.keyboard("{Escape}");
  },
};

export const OneRow: Story = {
  args: {
    rows: [
      {
        id: "serverErrors",
        label: "Serverfehler",
        runs: [
          { from: at(8), to: at(12), state: "passed" },
          { from: at(12), to: at(13), state: "failed" },
          { from: at(13), to: at(40), state: "passed" },
        ],
      },
    ],
  },
};

export const Table: Story = {
  play: async ({ canvas }) => {
    const [toTable] = canvas.getAllByRole("radio", { name: "Tabelle" });
    if (toTable === undefined) {
      throw new Error("The switch to the table is missing.");
    }
    await userEvent.click(toTable);
    const table = await canvas.findByRole("grid", { name: "Prüfungen" });
    await expect(table).toBeVisible();
    // A heading row and one row per stretch.
    await expect(table.querySelectorAll('[role="row"]').length).toBeGreaterThan(
      12,
    );
  },
};
