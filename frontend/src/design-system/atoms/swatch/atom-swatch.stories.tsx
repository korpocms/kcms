import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import type { PlotColorRole } from "../plot/roles/plot-color-role.ts";
import { AtomSwatch } from "./atom-swatch.tsx";

const colors: readonly PlotColorRole[] = [
  "series1",
  "series2",
  "series3",
  "series4",
  "series5",
  "series6",
  "series7",
  "series8",
  "other",
  "muted",
  "passed",
  "failed",
];

const levels: readonly PlotColorRole[] = [
  "level1",
  "level2",
  "level3",
  "level4",
  "level5",
];

const meta = {
  title: "Atoms/Swatch",
  component: AtomSwatch,
  args: { color: "series1", shape: "line" },
} satisfies Meta<typeof AtomSwatch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Line: Story = {
  play: async ({ canvasElement }) => {
    const swatches = canvasElement.querySelectorAll('[aria-hidden="true"]');
    await expect(swatches).toHaveLength(2);
  },
};

export const Area: Story = {
  args: { shape: "area", pattern: "solid" },
};

export const Colors: Story = {
  render: (args) => (
    <div>
      {colors.map((color) => (
        <AtomSwatch key={color} color={color} shape={args.shape} />
      ))}
    </div>
  ),
  args: { shape: "area" },
};

export const Levels: Story = {
  render: (args) => (
    <div>
      {levels.map((color) => (
        <AtomSwatch key={color} color={color} shape={args.shape} />
      ))}
    </div>
  ),
  args: { shape: "area" },
};

export const Hatched: Story = {
  args: { color: "failed", shape: "area", pattern: "hatched" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("svg path")).toHaveLength(2);
  },
};

/** A colour that is data, such as of a palette, drawn with an outline. */
export const CssColor: Story = {
  render: (args) => (
    <div>
      <AtomSwatch color={{ css: "#1E7B34" }} shape={args.shape} />
      <AtomSwatch color={{ css: "#FFFFFF" }} shape={args.shape} />
    </div>
  ),
  args: { shape: "area" },
};
