import type { Meta, StoryObj } from "@storybook/react-vite";
import { TextField } from "react-aria-components";
import { expect } from "storybook/test";
import { AtomInput } from "../input/atom-input.tsx";
import { AtomFieldError } from "./atom-field-error.tsx";

/**
 * The error shows only while its field container is invalid, so the
 * stories place it below the input of an invalid field.
 */
const meta = {
  title: "Atoms/FieldError",
  component: AtomFieldError,
  args: {
    text: "Bitte gib eine gültige E-Mail-Adresse ein.",
  },
  render: (args) => (
    <TextField aria-label="E-Mail-Adresse" isInvalid validationBehavior="aria">
      <AtomInput />
      <AtomFieldError {...args} />
    </TextField>
  ),
} satisfies Meta<typeof AtomFieldError>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithText: Story = {
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("textbox", { name: "E-Mail-Adresse" });
    await expect(input).toHaveAccessibleDescription(
      "Bitte gib eine gültige E-Mail-Adresse ein.",
    );
  },
};

export const WithoutText: Story = {
  args: { text: undefined },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByText("Bitte gib eine gültige E-Mail-Adresse ein."),
    ).toBeNull();
  },
};
