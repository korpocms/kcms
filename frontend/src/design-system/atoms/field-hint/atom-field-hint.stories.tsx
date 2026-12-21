import type { Meta, StoryObj } from "@storybook/react-vite";
import { TextField } from "react-aria-components";
import { expect } from "storybook/test";
import { AtomInput } from "../input/atom-input.tsx";
import { AtomFieldHint } from "./atom-field-hint.tsx";

/**
 * The hint describes the input of its field container, so the stories
 * place it below an input with an accessible name.
 */
const meta = {
  title: "Atoms/FieldHint",
  component: AtomFieldHint,
  args: {
    text: "Nur für den Vorstand sichtbar.",
  },
  render: (args) => (
    <TextField aria-label="Telefonnummer">
      <AtomInput />
      <AtomFieldHint {...args} />
    </TextField>
  ),
} satisfies Meta<typeof AtomFieldHint>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithText: Story = {
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("textbox", { name: "Telefonnummer" });
    await expect(input).toHaveAccessibleDescription(
      "Nur für den Vorstand sichtbar.",
    );
  },
};

export const WithoutText: Story = {
  args: { text: undefined },
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("textbox", { name: "Telefonnummer" });
    await expect(input).not.toHaveAttribute("aria-describedby");
  },
};
