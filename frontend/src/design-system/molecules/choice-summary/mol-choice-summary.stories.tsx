import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { MolChoiceSummary } from "./mol-choice-summary.tsx";

const meta = {
  title: "Molecules/ChoiceSummary",
  component: MolChoiceSummary,
  args: {
    label: "Veranstaltung",
    title: "Stammtisch",
    detail: "Dienstag, 8. Dezember 2026 · 12 Fotos",
    glyph: glyphs.calendar,
    change: { label: "Ändern", onPress: fn() },
  },
} satisfies Meta<typeof MolChoiceSummary>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The chosen item; "Ändern" leads to the choice. */
export const Default: Story = {};

/** "Ändern" calls onPress. */
export const Change: Story = {
  play: async ({ args, canvas }) => {
    const [change] = canvas.getAllByRole("button", { name: "Ändern" });
    await userEvent.click(change as HTMLElement);
    await expect(args.change.onPress).toHaveBeenCalled();
  },
};
