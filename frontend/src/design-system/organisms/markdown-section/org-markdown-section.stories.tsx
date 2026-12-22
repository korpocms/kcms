import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { OrgMarkdownSection } from "./org-markdown-section.tsx";

const meta = {
  title: "Organisms/MarkdownSection",
  component: OrgMarkdownSection,
  args: {
    title: "Vita",
    markdown:
      "Studiert **Maschinenbau** an der FH Münster.\n\n- Schriftwart im SoSe 2025",
    emptyText: "Noch keine Vita.",
    action: { label: "Bearbeiten", onPress: fn() },
  },
} satisfies Meta<typeof OrgMarkdownSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Written: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Maschinenbau")[0]).toBeVisible();
  },
};

export const Empty: Story = {
  args: { markdown: "" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Vita.")[0]).toBeVisible();
  },
};
