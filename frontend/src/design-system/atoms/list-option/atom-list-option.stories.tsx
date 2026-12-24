import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import type { PlotColorRole } from "../plot/roles/plot-color-role.ts";
import { AtomListOption } from "./atom-list-option.tsx";

const tints: readonly PlotColorRole[] = [
  "series1",
  "series2",
  "series3",
  "series4",
  "series5",
  "series6",
  "series7",
  "series8",
  "other",
  "muted",
  "passed",
  "failed",
  "level1",
  "level2",
  "level3",
  "level4",
  "level5",
];

const meta = {
  title: "Atoms/ListOption",
  component: AtomListOption,
  args: {
    label: "Max Muster",
    detail: "Bursch",
    isSelected: false,
    onPress: fn(),
  },
} satisfies Meta<typeof AtomListOption>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Unselected: Story = {
  play: async ({ args, canvas }) => {
    const [option] = canvas.getAllByRole("button", { name: /Max Muster/ });
    await userEvent.click(option);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
  },
};

export const Movable: Story = {
  args: { onMove: fn() },
  play: async ({ args, canvas }) => {
    const [option] = canvas.getAllByRole("button", { name: /Max Muster/ });
    option.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect(args.onMove).toHaveBeenCalledWith("down");
  },
};

export const Selected: Story = {
  args: { isSelected: true },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { current: true })).toHaveLength(
      2,
    );
  },
};

export const Struck: Story = {
  args: { label: "Convent", detail: "So, 27.12.", isStruck: true },
  play: async ({ canvas }) => {
    for (const label of canvas.getAllByText("Convent")) {
      await expect(label).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

// Every tint at once; the keyboard focus on the first entry shows its
// dimmed colour, as the pointer resting on it would.
export const Tinted: Story = {
  args: { detail: undefined, onHoverChange: fn() },
  render: (args) => (
    <div>
      {tints.map((tint) => (
        <AtomListOption
          key={tint}
          label={tint}
          tint={tint}
          isSelected={args.isSelected}
          onPress={args.onPress}
          onHoverChange={args.onHoverChange}
        />
      ))}
    </div>
  ),
  play: async ({ args, canvas }) => {
    const [first] = canvas.getAllByRole("button", { name: "series1" });
    if (first === undefined) {
      throw new Error("The entry series1 is missing.");
    }
    await userEvent.tab();
    await expect(first).toHaveFocus();
    await expect(args.onHoverChange).toHaveBeenLastCalledWith(true);
    await userEvent.hover(first);
    await userEvent.unhover(first);
    await expect(args.onHoverChange).toHaveBeenLastCalledWith(false);
  },
};
