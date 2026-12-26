import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomRemovableChip } from "./atom-removable-chip.tsx";

const meta = {
  title: "Atoms/RemovableChip",
  component: AtomRemovableChip,
  args: {
    label: "Protokolle",
    removeLabel: "Ordner Protokolle entfernen",
    onRemove: fn(),
  },
} satisfies Meta<typeof AtomRemovableChip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Short: Story = {
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", {
      name: "Ordner Protokolle entfernen",
    });
    await userEvent.click(remove);
    await expect(args.onRemove).toHaveBeenCalledTimes(1);
  },
};

export const LongLabel: Story = {
  args: {
    label:
      "Protokolle der Convente und Kneipen seit dem Wintersemester 1998/99",
    removeLabel: "Ordner entfernen",
  },
};

/** A value that does not apply, such as a search part the list cannot use. */
export const Unapplied: Story = {
  args: {
    label: "status:",
    removeLabel: "status: entfernen, wird nicht angewendet",
    isUnapplied: true,
  },
};
