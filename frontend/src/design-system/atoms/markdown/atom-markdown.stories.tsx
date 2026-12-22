import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomMarkdown } from "./atom-markdown.tsx";

const meta = {
  title: "Atoms/Markdown",
  component: AtomMarkdown,
  args: {
    markdown: [
      "Aufgewachsen in **Beckum**, studiert *Maschinenbau*.",
      "",
      "### In der Verbindung",
      "- Schriftwart im SoSe 2025",
      "- Consenior im WS 2026/27",
      "",
      "1. Erstens",
      "2. Zweitens",
      "",
      "> Ein Zitat.",
      "",
      "Mehr auf [der Website](https://example.org) oder <b>kein HTML</b>.",
    ].join("\n"),
  },
} satisfies Meta<typeof AtomMarkdown>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Formatted: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "In der Verbindung" })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "der Website" })[0],
    ).toHaveAttribute("href", "https://example.org");
    await expect(canvas.getAllByText(/<b>kein HTML<\/b>/)[0]).toBeVisible();
  },
};

export const UnsafeLink: Story = {
  args: { markdown: "Ein [Trick](javascript:alert(1)) bleibt Text." },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("link")).toHaveLength(0);
  },
};
