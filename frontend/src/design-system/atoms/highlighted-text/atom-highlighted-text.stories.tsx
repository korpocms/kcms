import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomHighlightedText } from "./atom-highlighted-text.tsx";

const meta = {
  title: "Atoms/HighlightedText",
  component: AtomHighlightedText,
  args: { text: "Domenik Weber", highlights: [[8, 13]] },
} satisfies Meta<typeof AtomHighlightedText>;

export default meta;

type Story = StoryObj<typeof meta>;

export const OneMatch: Story = {
  play: async ({ canvasElement }) => {
    const marks = [...canvasElement.querySelectorAll("mark")];
    // One mark per theme.
    await expect(marks.map((mark) => mark.textContent)).toEqual([
      "Weber",
      "Weber",
    ]);
  },
};

// Ranges in any order that overlap and reach past the end are merged and
// cut to the text.
export const SeveralMatches: Story = {
  args: {
    text: "Getränkerechnung Weber 2025.xlsx",
    highlights: [
      [17, 22],
      [0, 4],
      [2, 8],
      [27, 99],
    ],
  },
  play: async ({ canvasElement }) => {
    const [light] = canvasElement.querySelectorAll(
      "[data-testid=kcms-story] > *",
    );
    const marks = [...(light?.querySelectorAll("mark") ?? [])];
    await expect(marks.map((mark) => mark.textContent)).toEqual([
      "Getränke",
      "Weber",
      ".xlsx",
    ]);
    await expect(light).toHaveTextContent("Getränkerechnung Weber 2025.xlsx");
  },
};

export const NoMatch: Story = {
  args: { text: "Protokoll der Kneipe", highlights: [] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("mark")).toHaveLength(0);
  },
};

// A guessed match is underlined with dots instead of tinted.
export const Guess: Story = {
  args: { text: "Domenik Weber", highlights: [[8, 13]], look: "guess" },
  play: async ({ canvasElement }) => {
    const marks = [...canvasElement.querySelectorAll("mark")];
    await expect(marks.map((mark) => mark.textContent)).toEqual([
      "Weber",
      "Weber",
    ]);
    for (const mark of marks) {
      await expect(getComputedStyle(mark).textDecorationStyle).toBe("dotted");
    }
  },
};
