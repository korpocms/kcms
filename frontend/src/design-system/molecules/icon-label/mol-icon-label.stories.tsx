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

export const WithHighlightsAndDetail: Story = {
  args: {
    glyph: glyphs.document,
    label: "Protokoll Konvent.pdf",
    iconLabel: "Datei",
    highlights: [[0, 9]],
    detail: "Vorstand / Protokolle",
  },
  play: async ({ canvas }) => {
    for (const mark of canvas.getAllByText("Protokoll")) {
      await expect(mark.tagName).toBe("MARK");
    }
    for (const detail of canvas.getAllByText("Vorstand / Protokolle")) {
      await expect(detail).toBeVisible();
    }
  },
};

export const WithGuessedHighlights: Story = {
  args: {
    glyph: glyphs.document,
    label: "Protokoll Konvent.pdf",
    iconLabel: "Datei",
    highlights: [[0, 9]],
    isGuess: true,
    detail: "Vorstand / Protokolle",
  },
  play: async ({ canvas }) => {
    for (const mark of canvas.getAllByText("Protokoll")) {
      await expect(mark.tagName).toBe("MARK");
      await expect(getComputedStyle(mark).textDecorationStyle).toBe("dotted");
    }
  },
};

export const OnAccentTile: Story = {
  args: { tile: "accent", iconLabel: "Ordner" },
};

export const OnQuietTile: Story = {
  args: {
    glyph: glyphs.document,
    label: "Protokoll.pdf",
    iconLabel: "Datei",
    tile: "quiet",
  },
};
