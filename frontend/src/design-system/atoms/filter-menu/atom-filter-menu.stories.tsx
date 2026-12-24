import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent } from "storybook/test";
import { AtomFilterMenu } from "./atom-filter-menu.tsx";

const changeVisibility = fn();
const selectNewest = fn();

const meta = {
  title: "Atoms/FilterMenu",
  component: AtomFilterMenu,
  args: {
    label: "Filter",
    only: "nur",
    sections: [
      {
        kind: "multi",
        id: "visibility",
        title: "Sichtbarkeit",
        selectedIds: ["internal", "public"],
        defaultIds: ["internal", "public"],
        options: [
          { id: "internal", label: "Intern (18)" },
          { id: "public", label: "Öffentlich (6)" },
        ],
        onChange: changeVisibility,
      },
      {
        kind: "single",
        id: "order",
        title: "Reihenfolge",
        selectedId: "oldest",
        options: [
          { id: "oldest", label: "Älteste zuerst", onSelect: fn() },
          { id: "newest", label: "Neueste zuerst", onSelect: selectNewest },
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
      canvas.getAllByRole("button", { name: "Filter" })[0] as HTMLElement,
    );
    await expect(
      await screen.findByRole("checkbox", { name: "Intern (18)" }),
    ).toBeChecked();
    await expect(
      screen.getByRole("button", { name: "Filter zurücksetzen" }),
    ).toBeDisabled();
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Öffentlich (6)" }),
    );
    await expect(changeVisibility).toHaveBeenLastCalledWith(["internal"]);
    await userEvent.click(
      screen.getByRole("button", { name: "nur Öffentlich (6)" }),
    );
    await expect(changeVisibility).toHaveBeenLastCalledWith(["public"]);
    await userEvent.click(
      screen.getByRole("radio", { name: "Neueste zuerst" }),
    );
    await expect(selectNewest).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
  },
};

export const Filtered: Story = {
  args: {
    sections: [
      {
        kind: "multi",
        id: "visibility",
        title: "Sichtbarkeit",
        selectedIds: ["public"],
        defaultIds: ["internal", "public"],
        options: [
          { id: "internal", label: "Intern (18)" },
          { id: "public", label: "Öffentlich (6)" },
        ],
        onChange: changeVisibility,
      },
    ],
  },
  play: async ({ args, canvas }) => {
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Filter (1)" })[0] as HTMLElement,
    );
    changeVisibility.mockClear();
    // The last checked option stays checked: an empty filter shows nothing.
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Öffentlich (6)" }),
    );
    await expect(changeVisibility).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole("button", { name: "Filter zurücksetzen" }),
    );
    await expect(args.reset.onReset).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
  },
};

const levels = (selectedId: string) => [
  {
    kind: "single" as const,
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
