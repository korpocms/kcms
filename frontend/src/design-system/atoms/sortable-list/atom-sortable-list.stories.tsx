import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomSortableList } from "./atom-sortable-list.tsx";

const meta = {
  title: "Atoms/SortableList",
  component: AtomSortableList,
  args: {
    label: "Kapitel",
    selectedId: "history",
    entries: [
      { id: "intro", label: "Einleitung", isSelectable: true },
      {
        id: "history",
        label: "Geschichte",
        detail: "Von der Gründung 1901 bis heute",
        isSelectable: true,
      },
      { id: "locked", label: "Anhang", isSelectable: false },
    ],
    onSelect: fn(),
    onMove: fn(),
  },
} satisfies Meta<typeof AtomSortableList>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Pressing a row selects it, unless it cannot be selected. */
export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [locked] = canvas.getAllByText("Anhang");
    await userEvent.click(locked as HTMLElement);
    await expect(args.onSelect).not.toHaveBeenCalled();
    const [intro] = canvas.getAllByText("Einleitung");
    await userEvent.click(intro as HTMLElement);
    await expect(args.onSelect).toHaveBeenCalledWith("intro");
    (document.activeElement as HTMLElement).blur();
  },
};
