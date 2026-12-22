import type { Meta, StoryObj } from "@storybook/react-vite";
import { TextField } from "react-aria-components";
import { expect, userEvent } from "storybook/test";
import { AtomInput } from "./atom-input.tsx";

/**
 * The input takes its label and validity from a field container, so the
 * stories place it in one with an accessible name.
 */
const meta = {
  title: "Atoms/Input",
  component: AtomInput,
} satisfies Meta<typeof AtomInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  render: () => (
    <TextField aria-label="Vorname">
      <AtomInput />
    </TextField>
  ),
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("textbox", { name: "Vorname" });
    await userEvent.type(input, "Anna");
    await expect(input).toHaveValue("Anna");
    input.blur();
  },
};

export const Filled: Story = {
  render: () => (
    <TextField aria-label="Vorname" defaultValue="Anna">
      <AtomInput />
    </TextField>
  ),
};

export const Invalid: Story = {
  render: () => (
    <TextField aria-label="Vorname" isInvalid validationBehavior="aria">
      <AtomInput />
    </TextField>
  ),
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByRole("textbox", { name: "Vorname" })) {
      await expect(input).toHaveAttribute("aria-invalid", "true");
    }
  },
};

export const Focused: Story = {
  render: () => (
    <TextField aria-label="Vorname">
      <AtomInput />
    </TextField>
  ),
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("textbox", { name: "Vorname" });
    await userEvent.tab();
    await expect(input).toHaveFocus();
  },
};

export const WithSuggestions: Story = {
  render: () => (
    <TextField aria-label="Dresscode">
      <AtomInput suggestions={["Zivil", "Kleines Couleur", "Vollcouleur"]} />
    </TextField>
  ),
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByRole("combobox", {
      name: "Dresscode",
    })) {
      await expect(input).toHaveAttribute("list");
    }
  },
};
