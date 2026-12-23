import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MolStatTile } from "./mol-stat-tile.tsx";

const meta = {
  title: "Molecules/StatTile",
  component: MolStatTile,
  args: {
    label: "Suche, p95",
    value: "182 ms",
    comparison: "Budget 300 ms",
    status: "passed",
    statusLabel: "Im Budget",
  },
} satisfies Meta<typeof MolStatTile>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Passed: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("182 ms")).toHaveLength(2);
    await expect(canvas.getAllByText("Im Budget")).toHaveLength(2);
  },
};

export const Failed: Story = {
  args: {
    value: "412 ms",
    status: "failed",
    statusLabel: "Über dem Budget",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Über dem Budget")).toHaveLength(2);
  },
};

export const WithoutJudgement: Story = {
  args: {
    label: "Parallele Anfragen, Spitze",
    value: "3",
    comparison: "Kein Grenzwert gesetzt",
    status: "none",
    statusLabel: "Nicht geprüft",
  },
};

export const FigureOnly: Story = {
  args: {
    label: "Fehlgeschlagene Prüfstunden",
    value: "0",
    comparison: undefined,
    status: undefined,
    statusLabel: undefined,
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("img")).toHaveLength(0);
  },
};
