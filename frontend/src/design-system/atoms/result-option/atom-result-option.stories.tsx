import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomResultOption } from "./atom-result-option.tsx";

/**
 * An option belongs in a list box, so the stories place it in one.
 */
const meta = {
  title: "Atoms/ResultOption",
  component: AtomResultOption,
  args: {
    id: "ergebnis",
    href: "#mitglied",
    title: "Hans Weber",
    details: ["Alter Herr", "ausgetreten 2019"],
    glyph: glyphs.people,
    isActive: false,
    onHover: fn(),
  },
  decorators: [
    (Story) => (
      <div role="listbox" aria-label="Ergebnisse">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AtomResultOption>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Result: Story = {
  args: { appearance: "result" },
  play: async ({ args, canvas }) => {
    const [option] = canvas.getAllByRole("option", {
      name: "Hans Weber Alter Herr · ausgetreten 2019",
    });
    await expect(option).toHaveAttribute("href", "#mitglied");
    await expect(option).toHaveAttribute("aria-selected", "false");
    await expect(option).toHaveAttribute("tabindex", "-1");
    await userEvent.hover(option);
    await expect(args.onHover).toHaveBeenCalled();
    await userEvent.unhover(option);
  },
};

export const Active: Story = {
  args: { appearance: "result", isActive: true },
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("option")) {
      await expect(option).toHaveAttribute("aria-selected", "true");
    }
  },
};

export const Best: Story = {
  args: {
    appearance: "best",
    title: "Domenik Weber",
    details: ["Mitglied", "Bursch aktiv", "seit WS 2021/22"],
    isActive: true,
  },
};

export const More: Story = {
  args: {
    appearance: "more",
    title: "Alle 23 Mitglieder anzeigen",
    details: undefined,
    glyph: undefined,
  },
};

export const WithoutGlyph: Story = {
  args: { appearance: "result", glyph: undefined },
};
