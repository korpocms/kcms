import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomSwitch } from "./atom-switch.tsx";

const meta = {
  title: "Atoms/Switch",
  component: AtomSwitch,
  args: {
    label: "Öffentlich sichtbar",
    isSelected: false,
    onChange: fn(),
  },
} satisfies Meta<typeof AtomSwitch>;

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
  play: async ({ canvas }) => {
    for (const toggle of canvas.getAllByRole("switch")) {
      await expect(toggle).toBeChecked();
    }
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

export const Disabled: Story = {
  args: { isDisabled: true },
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
