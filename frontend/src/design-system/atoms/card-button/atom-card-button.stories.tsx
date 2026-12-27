import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomCardButton } from "./atom-card-button.tsx";

const meta = {
  title: "Atoms/CardButton",
  component: AtomCardButton,
  args: {
    label: "Stammtisch",
    accessibleLabel: "Stammtisch: Fotos hinzufügen",
    onPress: fn(),
  },
} satisfies Meta<typeof AtomCardButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", {
      name: "Stammtisch: Fotos hinzufügen",
    });
    await userEvent.click(button);
    await expect(args.onPress).toHaveBeenCalled();
  },
};
