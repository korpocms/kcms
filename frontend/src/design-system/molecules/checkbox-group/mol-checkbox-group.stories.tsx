import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolCheckboxGroup } from "./mol-checkbox-group.tsx";

const meta = {
  title: "Molecules/CheckboxGroup",
  component: MolCheckboxGroup,
  args: {
    label: "Benachrichtigungen",
    options: [
      { value: "events", label: "Neue Veranstaltungen" },
      { value: "news", label: "Neuigkeiten aus dem Bund" },
      { value: "birthdays", label: "Geburtstage" },
    ],
    value: [],
    onChange: fn(),
  },
} satisfies Meta<typeof MolCheckboxGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NoneSelected: Story = {
  play: async ({ args, canvas }) => {
    const [group] = canvas.getAllByRole("group", {
      name: "Benachrichtigungen",
    });
    await expect(group).toBeInTheDocument();
    const [option] = canvas.getAllByRole("checkbox", { name: "Geburtstage" });
    await userEvent.click(option);
    await expect(args.onChange).toHaveBeenCalledWith(["birthdays"]);
  },
};

export const SomeSelected: Story = {
  args: { value: ["events", "news"] },
  play: async ({ canvas }) => {
    const [events] = canvas.getAllByRole("checkbox", {
      name: "Neue Veranstaltungen",
    });
    await expect(events).toBeChecked();
  },
};

export const WithHint: Story = {
  args: { hint: "Wir senden höchstens eine E-Mail pro Woche." },
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("checkbox", {
      name: "Geburtstage",
    })) {
      await expect(option).toHaveAccessibleDescription(
        "Wir senden höchstens eine E-Mail pro Woche.",
      );
    }
  },
};

export const WithError: Story = {
  args: {
    error: "Bitte wähle mindestens eine Benachrichtigung.",
    isRequired: true,
  },
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("checkbox", {
      name: "Geburtstage",
    })) {
      await expect(option).toHaveAttribute("aria-invalid", "true");
    }
  },
};

export const WithDisabledOption: Story = {
  args: {
    value: ["events"],
    options: [
      { value: "events", label: "Neue Veranstaltungen", isDisabled: true },
      { value: "news", label: "Neuigkeiten aus dem Bund" },
    ],
    hint: "Neue Veranstaltungen erhalten alle Mitglieder.",
  },
};

export const Disabled: Story = {
  args: { value: ["news"], isDisabled: true },
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("checkbox")) {
      await expect(option).toBeDisabled();
    }
  },
};
