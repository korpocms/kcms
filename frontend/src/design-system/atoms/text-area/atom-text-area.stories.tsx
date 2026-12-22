import type { Meta, StoryObj } from "@storybook/react-vite";
import { TextField } from "react-aria-components";
import { expect, userEvent } from "storybook/test";
import { AtomTextArea } from "./atom-text-area.tsx";

/**
 * The text area takes its label and validity from a field container, so
 * the stories place it in one with an accessible name.
 */
const meta = {
  title: "Atoms/TextArea",
  component: AtomTextArea,
} satisfies Meta<typeof AtomTextArea>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  render: () => (
    <TextField aria-label="Beschreibung">
      <AtomTextArea />
    </TextField>
  ),
  play: async ({ canvas }) => {
    const [area] = canvas.getAllByRole("textbox", { name: "Beschreibung" });
    await userEvent.type(area, "Erste Zeile{Enter}Zweite Zeile");
    await expect(area).toHaveValue("Erste Zeile\nZweite Zeile");
    area.blur();
  },
};

export const Filled: Story = {
  render: () => (
    <TextField
      aria-label="Beschreibung"
      defaultValue={
        "Traditionelle Kneipe zum Jahresende.\nAnschließend Ausklang im Garten."
      }
    >
      <AtomTextArea />
    </TextField>
  ),
};

export const Invalid: Story = {
  render: () => (
    <TextField aria-label="Beschreibung" isInvalid validationBehavior="aria">
      <AtomTextArea />
    </TextField>
  ),
  play: async ({ canvas }) => {
    for (const area of canvas.getAllByRole("textbox", {
      name: "Beschreibung",
    })) {
      await expect(area).toHaveAttribute("aria-invalid", "true");
    }
  },
};
