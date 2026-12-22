import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent } from "storybook/test";
import { AtomFilterMenu } from "./atom-filter-menu.tsx";

const selectOpen = fn();
const selectArchived = fn();

const meta = {
  title: "Atoms/FilterMenu",
  component: AtomFilterMenu,
  args: {
    label: "Filtern",
    sections: [
      {
        id: "shown",
        title: "Anzeigen",
        selectedId: "open",
        options: [
          { id: "open", label: "Offen", onSelect: selectOpen },
          { id: "archived", label: "Archiviert", onSelect: selectArchived },
        ],
      },
    ],
    reset: { label: "Filter zurücksetzen", onReset: fn() },
  },
} satisfies Meta<typeof AtomFilterMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Filtern" });
    await userEvent.click(trigger);
    await expect(
      await screen.findByRole("menuitemradio", { name: "Offen" }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
      screen.getByRole("menuitem", { name: "Filter zurücksetzen" }),
    ).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(
      screen.getByRole("menuitemradio", { name: "Archiviert" }),
    );
    await expect(selectArchived).toHaveBeenCalledTimes(1);
  },
};

export const Filtered: Story = {
  args: {
    sections: [
      {
        id: "shown",
        title: "Anzeigen",
        selectedId: "archived",
        options: [
          { id: "open", label: "Offen", onSelect: selectOpen },
          { id: "archived", label: "Archiviert", onSelect: selectArchived },
        ],
      },
    ],
  },
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Filtern" });
    await userEvent.click(trigger);
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Filter zurücksetzen" }),
    );
    await expect(args.reset.onReset).toHaveBeenCalledTimes(1);
  },
};
