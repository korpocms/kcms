import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent } from "storybook/test";
import { AtomFilterMenu } from "./atom-filter-menu.tsx";

const selectOpen = fn();
const selectArchived = fn();

const meta = {
  title: "Atoms/FilterMenu",
  component: AtomFilterMenu,
  args: {
    label: "Filter",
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
    await userEvent.click(
      canvas.getAllByRole("button", { name: /^Filter/ })[0] as HTMLElement,
    );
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
    await userEvent.click(
      canvas.getAllByRole("button", { name: /^Filter/ })[0] as HTMLElement,
    );
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Filter zurücksetzen" }),
    );
    await expect(args.reset.onReset).toHaveBeenCalledTimes(1);
  },
};

const levels = (selectedId: string) => [
  {
    id: "level",
    title: "Mindeststufe",
    selectedId,
    defaultId: "warning",
    options: [
      { id: "debug", label: "Debug", onSelect: fn() },
      { id: "info", label: "Info", onSelect: fn() },
      { id: "notice", label: "Hinweis", onSelect: fn() },
      { id: "warning", label: "Warnung", onSelect: fn() },
      { id: "error", label: "Fehler", onSelect: fn() },
      { id: "emergency", label: "Notfall", onSelect: fn() },
    ],
  },
];

// The default of a section need not be its first option: here the level
// list counts "Warnung" as unfiltered.
export const DefaultNotFirst: Story = {
  args: { sections: levels("warning") },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: /^Filter/ })[0],
    ).toHaveAccessibleName("Filter");
  },
};

export const DefaultNotFirstFiltered: Story = {
  args: { sections: levels("debug") },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: /^Filter/ })[0],
    ).toHaveAccessibleName("Filter (1)");
  },
};
