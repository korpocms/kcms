import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent } from "storybook/test";
import { MolFilterSingleSelect } from "../filter-single-select/mol-filter-single-select.tsx";
import { MolFilterMenu } from "./mol-filter-menu.tsx";

const meta = {
  title: "Molecules/FilterMenu",
  component: MolFilterMenu,
  args: {
    label: "Filter",
    changed: 0,
    count: 2,
    reset: { label: "Filter zurücksetzen", onReset: fn() },
    children: (
      <MolFilterSingleSelect
        title="Reihenfolge"
        options={[
          { id: "oldest", label: "Älteste zuerst" },
          { id: "newest", label: "Neueste zuerst" },
        ]}
        selectedId="oldest"
        onChange={fn()}
      />
    ),
  },
} satisfies Meta<typeof MolFilterMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Nothing filtered: the reset rests. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: "Filter" });
    await userEvent.click(filter as HTMLElement);
    await expect(
      await screen.findByRole("button", { name: "Filter zurücksetzen" }),
    ).toBeDisabled();
    await userEvent.keyboard("{Escape}");
  },
};

/** Changed sections tint the button and count; the reset is enabled. */
export const Filtered: Story = {
  args: { changed: 1 },
  play: async ({ args, canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: "Filter (1)" });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await screen.findByRole("button", { name: "Filter zurücksetzen" }),
    );
    await expect(args.reset.onReset).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
  },
};
