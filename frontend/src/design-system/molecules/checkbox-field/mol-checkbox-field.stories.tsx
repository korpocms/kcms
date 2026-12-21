import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolCheckboxField } from "./mol-checkbox-field.tsx";

const meta = {
  title: "Molecules/CheckboxField",
  component: MolCheckboxField,
  args: {
    label: "Ehrenmitglied",
    isSelected: false,
    onChange: fn(),
  },
} satisfies Meta<typeof MolCheckboxField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {
  play: async ({ args, canvas }) => {
    const [checkbox] = canvas.getAllByRole("checkbox", {
      name: "Ehrenmitglied",
    });
    await expect(checkbox).not.toBeChecked();
    await userEvent.click(checkbox);
    await expect(args.onChange).toHaveBeenCalledWith(true);
  },
};

export const Checked: Story = {
  args: { isSelected: true },
  play: async ({ args, canvas }) => {
    const [checkbox] = canvas.getAllByRole("checkbox");
    await expect(checkbox).toBeChecked();
    await userEvent.click(checkbox);
    await expect(args.onChange).toHaveBeenCalledWith(false);
  },
};

export const WithHint: Story = {
  args: {
    hint: "Ehrenmitglieder zahlen keinen Beitrag.",
  },
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toHaveAccessibleDescription(
        "Ehrenmitglieder zahlen keinen Beitrag.",
      );
    }
  },
};

export const WithError: Story = {
  args: {
    label: "Ich stimme der Satzung zu",
    error: "Bitte stimme der Satzung zu.",
    isRequired: true,
  },
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toHaveAttribute("aria-invalid", "true");
      await expect(checkbox).toHaveAccessibleDescription(
        "Bitte stimme der Satzung zu.",
      );
    }
  },
};

export const WithHintAndError: Story = {
  args: {
    label: "Ich stimme der Satzung zu",
    hint: "Die Satzung liegt im Downloadbereich.",
    error: "Bitte stimme der Satzung zu.",
  },
};

export const Disabled: Story = {
  args: { isSelected: true, isDisabled: true },
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toBeDisabled();
    }
  },
};
