import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomChoiceCard } from "./atom-choice-card.tsx";

const meta = {
  title: "Atoms/ChoiceCard",
  component: AtomChoiceCard,
  args: {
    label: "Veranstaltung",
    title: "Stammtisch",
    detail: "Dienstag, 8. Dezember 2026 · 12 Fotos",
    glyph: glyphs.calendar,
    actionLabel: "Ändern",
    onPress: fn(),
  },
} satisfies Meta<typeof AtomChoiceCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The chosen item as a card. */
export const Default: Story = {};

/** A press anywhere on the card calls onPress. */
export const Press: Story = {
  play: async ({ args, canvas }) => {
    const [card] = canvas.getAllByRole("button", { name: /Stammtisch/ });
    await userEvent.click(card as HTMLElement);
    await expect(args.onPress).toHaveBeenCalled();
  },
};
