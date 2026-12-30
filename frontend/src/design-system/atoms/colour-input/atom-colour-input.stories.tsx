import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";
import { AtomColourInput } from "./atom-colour-input.tsx";

const meta = {
  title: "Atoms/ColourInput",
  component: AtomColourInput,
  args: {
    label: "Farbe wählen",
    value: "#1e7b34",
    onChange: fn(),
  },
} satisfies Meta<typeof AtomColourInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Picked: Story = {
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByLabelText("Farbe wählen");
    await expect(input).toHaveValue("#1e7b34");
    fireEvent.input(input, { target: { value: "#c8102e" } });
    await expect(args.onChange).toHaveBeenCalledWith("#c8102e");
  },
};

/** A white colour stays visible inside the outline of the well. */
export const White: Story = {
  args: { value: "#ffffff" },
};
