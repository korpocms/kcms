import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolRadioGroup } from "./mol-radio-group.tsx";

const meta = {
  title: "Molecules/RadioGroup",
  component: MolRadioGroup,
  args: {
    label: "Status",
    options: [
      { value: "active", label: "Aktiv" },
      { value: "inactive", label: "Inaktiv" },
      { value: "honorary", label: "Ehrenmitglied" },
    ],
    value: null,
    onChange: fn(),
  },
} satisfies Meta<typeof MolRadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NoneSelected: Story = {
  play: async ({ args, canvas }) => {
    const [group] = canvas.getAllByRole("radiogroup", { name: "Status" });
    await expect(group).toBeInTheDocument();
    const [option] = canvas.getAllByRole("radio", { name: "Inaktiv" });
    await userEvent.click(option);
    await expect(args.onChange).toHaveBeenCalledWith("inactive");
  },
};

export const Selected: Story = {
  args: { value: "active" },
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("radio", { name: "Aktiv" })) {
      await expect(option).toBeChecked();
    }
  },
};

export const WithHint: Story = {
  args: {
    value: "active",
    hint: "Inaktive Mitglieder erhalten keine Einladungen.",
  },
  play: async ({ canvas }) => {
    for (const group of canvas.getAllByRole("radiogroup")) {
      await expect(group).toHaveAccessibleDescription(
        "Inaktive Mitglieder erhalten keine Einladungen.",
      );
    }
  },
};

export const WithDetails: Story = {
  args: {
    value: "active",
    options: [
      { value: "active", label: "Aktiv", detail: "17" },
      { value: "inactive", label: "Inaktiv", detail: "9" },
      { value: "honorary", label: "Ehrenmitglied", detail: "2" },
    ],
  },
  play: async ({ canvas }) => {
    const [option] = canvas.getAllByRole("radio", { name: "Aktiv" });
    await expect(option).toBeChecked();
    const [detail] = canvas.getAllByText("17");
    await expect(detail).toBeVisible();
  },
};

export const WithError: Story = {
  args: { error: "Bitte wähle einen Status.", isRequired: true },
  play: async ({ canvas }) => {
    for (const group of canvas.getAllByRole("radiogroup")) {
      await expect(group).toHaveAttribute("aria-invalid", "true");
    }
  },
};

export const WithDisabledOption: Story = {
  args: {
    value: "active",
    options: [
      { value: "active", label: "Aktiv" },
      { value: "honorary", label: "Ehrenmitglied", isDisabled: true },
    ],
  },
};

export const Disabled: Story = {
  args: { value: "inactive", isDisabled: true },
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("radio")) {
      await expect(option).toBeDisabled();
    }
  },
};

export const WithSwatches: Story = {
  args: {
    label: "Farbe",
    value: "violet",
    options: [
      { value: "violet", label: "Violett", swatch: "violet" },
      { value: "darkred", label: "Dunkelrot", swatch: "darkred" },
      { value: "pink", label: "Pink", swatch: "pink" },
      { value: "lightgreen", label: "Hellgrün", swatch: "lightgreen" },
      { value: "green", label: "Grün", swatch: "green" },
      { value: "blue", label: "Blau", swatch: "blue" },
      { value: "lightblue", label: "Hellblau", swatch: "lightblue" },
      { value: "graphite", label: "Graphit", swatch: "graphite" },
    ],
  },
  play: async ({ args, canvas }) => {
    const [option] = canvas.getAllByRole("radio", { name: "Hellblau" });
    await userEvent.click(option);
    await expect(args.onChange).toHaveBeenCalledWith("lightblue");
  },
};
