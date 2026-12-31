import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolSwitchField } from "./mol-switch-field.tsx";

const meta = {
  title: "Molecules/SwitchField",
  component: MolSwitchField,
  args: {
    label: "Öffentlich sichtbar",
    isSelected: false,
    onChange: fn(),
  },
} satisfies Meta<typeof MolSwitchField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Off: Story = {
  play: async ({ args, canvas }) => {
    const [toggle] = canvas.getAllByRole("switch", {
      name: "Öffentlich sichtbar",
    });
    await expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await expect(args.onChange).toHaveBeenCalledWith(true);
  },
};

export const On: Story = {
  args: { isSelected: true },
  play: async ({ args, canvas }) => {
    const [toggle] = canvas.getAllByRole("switch");
    await expect(toggle).toBeChecked();
    await userEvent.click(toggle);
    await expect(args.onChange).toHaveBeenCalledWith(false);
  },
};

export const WithDescription: Story = {
  args: {
    isSelected: true,
    description: "Gäste sehen die Veranstaltung auf der öffentlichen Seite.",
  },
  play: async ({ canvas }) => {
    for (const toggle of canvas.getAllByRole("switch")) {
      await expect(toggle).toHaveAccessibleDescription(
        "Gäste sehen die Veranstaltung auf der öffentlichen Seite.",
      );
    }
  },
};

export const LookCard: Story = {
  args: { look: "card" },
};

export const LookRow: Story = {
  args: {
    look: "row",
    description: "Gäste sehen die Veranstaltung auf der öffentlichen Seite.",
  },
};

export const LongText: Story = {
  args: {
    label:
      "Anschrift und Telefonnummer im Mitgliederverzeichnis für alle Mitglieder sichtbar machen",
    description:
      "Mitglieder können ihre Angaben jederzeit in ihrem Profil wieder verbergen. Der Vorstand sieht die Angaben immer.",
  },
};

export const Disabled: Story = {
  args: {
    description: "Nur der Vorstand kann diese Einstellung ändern.",
    isDisabled: true,
  },
  play: async ({ canvas }) => {
    for (const toggle of canvas.getAllByRole("switch")) {
      await expect(toggle).toBeDisabled();
    }
  },
};

export const DisabledOn: Story = {
  args: { isDisabled: true, isSelected: true },
};

export const Focused: Story = {
  play: async ({ canvas }) => {
    const [toggle] = canvas.getAllByRole("switch");
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
  },
};
