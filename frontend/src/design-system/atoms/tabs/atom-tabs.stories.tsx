import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomTabs } from "./atom-tabs.tsx";

const meta = {
  title: "Atoms/Tabs",
  component: AtomTabs,
  args: {
    label: "Bereiche des Mitglieds",
    items: [
      { id: "data", label: "Stammdaten", content: "Name, Anschrift, Kontakt" },
      { id: "offices", label: "Ämter", content: "Ämter im Lauf der Semester" },
      { id: "history", label: "Verlauf", content: "Alle Änderungen" },
    ],
  },
} satisfies Meta<typeof AtomTabs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const FirstSelected: Story = {
  play: async ({ canvas }) => {
    for (const tab of canvas.getAllByRole("tab", { name: "Stammdaten" })) {
      await expect(tab).toHaveAttribute("aria-selected", "true");
    }
    await expect(canvas.getAllByRole("tabpanel")).toHaveLength(2);
  },
};

export const Selected: Story = {
  args: { selectedId: "offices", onSelectionChange: fn() },
  play: async ({ args, canvas }) => {
    const [history] = canvas.getAllByRole("tab", { name: "Verlauf" });
    await userEvent.click(history);
    await expect(args.onSelectionChange).toHaveBeenCalledWith("history");
    for (const tab of canvas.getAllByRole("tab", { name: "Ämter" })) {
      await expect(tab).toHaveAttribute("aria-selected", "true");
    }
  },
};

export const KeyboardFocus: Story = {
  play: async ({ canvas }) => {
    const [first] = canvas.getAllByRole("tab", { name: "Stammdaten" });
    await userEvent.tab();
    await expect(first).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    const [second] = canvas.getAllByRole("tab", { name: "Ämter" });
    await expect(second).toHaveFocus();
    await expect(second).toHaveAttribute("aria-selected", "true");
  },
};
