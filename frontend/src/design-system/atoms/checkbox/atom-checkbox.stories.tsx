import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomCheckbox } from "./atom-checkbox.tsx";

const meta = {
  title: "Atoms/Checkbox",
  component: AtomCheckbox,
  args: {
    label: "Newsletter abonnieren",
    isSelected: false,
    onChange: fn(),
  },
} satisfies Meta<typeof AtomCheckbox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {
  play: async ({ args, canvas }) => {
    const [checkbox] = canvas.getAllByRole("checkbox", {
      name: "Newsletter abonnieren",
    });
    await expect(checkbox).not.toBeChecked();
    await userEvent.click(checkbox);
    await expect(args.onChange).toHaveBeenCalledWith(true);
  },
};

export const Checked: Story = {
  args: { isSelected: true },
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toBeChecked();
    }
  },
};

export const Indeterminate: Story = {
  args: { label: "Alle auswählen", isIndeterminate: true },
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toBePartiallyChecked();
    }
  },
};

export const Invalid: Story = {
  args: { label: "Ich stimme der Satzung zu", isInvalid: true },
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toHaveAttribute("aria-invalid", "true");
    }
  },
};

export const InvalidChecked: Story = {
  args: {
    label: "Ich stimme der Satzung zu",
    isInvalid: true,
    isSelected: true,
  },
};

export const Disabled: Story = {
  args: { isDisabled: true },
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toBeDisabled();
    }
  },
};

export const DisabledChecked: Story = {
  args: { isDisabled: true, isSelected: true },
};

export const LongLabel: Story = {
  args: {
    label:
      "Ich bin damit einverstanden, dass mein Name und meine Anschrift im Mitgliederverzeichnis für alle Mitglieder sichtbar sind.",
  },
};

export const Focused: Story = {
  play: async ({ canvas }) => {
    const [checkbox] = canvas.getAllByRole("checkbox");
    await userEvent.tab();
    await expect(checkbox).toHaveFocus();
  },
};
