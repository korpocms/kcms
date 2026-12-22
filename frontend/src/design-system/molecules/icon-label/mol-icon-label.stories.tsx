import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { MolIconLabel } from "./mol-icon-label.tsx";

const meta = {
  title: "Molecules/IconLabel",
  component: MolIconLabel,
  args: {
    glyph: glyphs.folder,
    label: "Belege Brauerei",
  },
} satisfies Meta<typeof MolIconLabel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Decorative: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("img")).toEqual([]);
  },
};

export const Labelled: Story = {
  args: { glyph: glyphs.document, label: "Protokoll.pdf", iconLabel: "Datei" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("img", { name: "Datei" })).toHaveLength(2);
  },
};
