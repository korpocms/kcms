import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomToggleGroup } from "./atom-toggle-group.tsx";

const meta = {
  title: "Atoms/ToggleGroup",
  component: AtomToggleGroup,
  args: {
    label: "Ansicht",
    options: [
      { id: "calendar", label: "Kalender", glyph: glyphs.calendar },
      { id: "list", label: "Liste", glyph: glyphs.list },
    ],
    selectedId: "calendar",
    onChange: fn(),
  },
} satisfies Meta<typeof AtomToggleGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [calendar] = canvas.getAllByRole("radio", { name: "Kalender" });
    await expect(calendar).toHaveAttribute("aria-checked", "true");
    const [list] = canvas.getAllByRole("radio", { name: "Liste" });
    await userEvent.click(list);
    await expect(args.onChange).toHaveBeenCalledWith("list");
  },
};

export const Text: Story = {
  args: {
    options: [
      { id: "week", label: "Woche" },
      { id: "month", label: "Monat" },
      { id: "year", label: "Jahr" },
    ],
    selectedId: "month",
  },
};

export const GlyphWithText: Story = {
  args: {
    options: [
      {
        id: "calendar",
        label: "Kalender",
        glyph: glyphs.calendar,
        showLabel: true,
      },
      { id: "list", label: "Liste", glyph: glyphs.list, showLabel: true },
    ],
  },
};

export const Mixed: Story = {
  args: {
    options: [
      { id: "calendar", label: "Kalender", glyph: glyphs.calendar },
      { id: "list", label: "Liste", glyph: glyphs.list, showLabel: true },
      { id: "year", label: "Jahr" },
    ],
  },
};
