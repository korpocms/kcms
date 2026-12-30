import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomColourBand } from "./atom-colour-band.tsx";
import type { ColourBandSizeRole } from "./roles/colour-band-size-role.ts";

const green = "#1b7a3e";
const black = "#1a1a1a";
const white = "#ffffff";
const silver = "#b8bcc2";
const gold = "#d4a017";
const red = "#c8102e";
const blue = "#1f4e9c";

const sizes: readonly ColourBandSizeRole[] = ["s", "m", "l"];

const meta = {
  title: "Atoms/ColourBand",
  component: AtomColourBand,
  args: {
    segments: [
      { units: 13.5, colour: green },
      { units: 13.5, colour: black },
    ],
    label: "Grün-Schwarz",
    size: "l",
  },
} satisfies Meta<typeof AtomColourBand>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TwoStripes: Story = {
  play: async ({ canvas }) => {
    const [band] = canvas.getAllByRole("img", { name: "Grün-Schwarz" });
    await expect(band.querySelectorAll("rect")).toHaveLength(3);
  },
};

export const ThreeStripes: Story = {
  args: {
    segments: [
      { units: 9, colour: green },
      { units: 9, colour: white },
      { units: 9, colour: gold },
    ],
    label: "Grün, Weiß, Gold",
  },
};

export const FourStripes: Story = {
  args: {
    segments: [
      { units: 6.75, colour: blue },
      { units: 6.75, colour: white },
      { units: 6.75, colour: red },
      { units: 6.75, colour: black },
    ],
    label: "Blau, Weiß, Rot, Schwarz",
  },
};

export const WithGround: Story = {
  args: {
    segments: [
      { units: 2, colour: red },
      { units: 23 / 3, colour: black },
      { units: 23 / 3, colour: red },
      { units: 23 / 3, colour: gold },
      { units: 2, colour: red },
    ],
    label: "Schwarz, Rot, Gold auf rotem Grund",
  },
};

export const WithPercussion: Story = {
  args: {
    segments: [
      { units: 1, colour: silver },
      { units: 4, colour: white },
      { units: 9.5, colour: green },
      { units: 9.5, colour: black },
      { units: 4, colour: white },
      { units: 1, colour: silver },
    ],
    label: "Grün-Schwarz auf weißem Grund mit silberner Perkussion",
  },
};

export const WithSplitPercussion: Story = {
  args: {
    segments: [
      { units: 1, colour: gold },
      { units: 9, colour: blue },
      { units: 9, colour: white },
      { units: 9, colour: gold },
      { units: 1, colour: blue },
    ],
    label: "Blau, Weiß, Gold mit goldener Perkussion oben und blauer unten",
  },
};

export const MissingColour: Story = {
  args: {
    segments: [
      { units: 13.5, colour: green },
      { units: 13.5, colour: null },
    ],
    label: "Grün-Weinrot",
  },
  play: async ({ canvas }) => {
    const [band] = canvas.getAllByRole("img", { name: "Grün-Weinrot" });
    await expect(band.querySelectorAll("path")).toHaveLength(1);
  },
};

export const Sizes: Story = {
  render: (args) => (
    <div>
      {sizes.map((size) => (
        <AtomColourBand
          key={size}
          segments={args.segments}
          label={`${args.label} ${size}`}
          size={size}
        />
      ))}
    </div>
  ),
};
