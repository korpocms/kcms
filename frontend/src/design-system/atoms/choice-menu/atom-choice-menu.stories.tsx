import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomChoiceMenu } from "./atom-choice-menu.tsx";

const meta = {
  title: "Atoms/Choice Menu",
  component: AtomChoiceMenu,
  args: {
    label: "Anzeigen",
    glyph: glyphs.filter,
    options: [
      { id: "all", label: "Alle Termine" },
      { id: "own", label: "Nur eigene" },
      { id: "others", label: "Nur fremde" },
    ],
    selectedId: "all",
    onChange: fn(),
  },
} satisfies Meta<typeof AtomChoiceMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const Open: Story = {
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", {
      name: "Anzeigen: Alle Termine",
    });
    await userEvent.click(button);
    const menu = await screen.findByRole("menu", {
      name: "Anzeigen: Alle Termine",
    });
    await expect(
      within(menu).getByRole("menuitemradio", { name: "Alle Termine" }),
    ).toHaveAttribute("aria-checked", "true");
    await userEvent.click(
      within(menu).getByRole("menuitemradio", { name: "Nur fremde" }),
    );
    await expect(args.onChange).toHaveBeenCalledWith("others");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    // Opens again for the screenshot.
    await userEvent.click(button);
    await screen.findByRole("menu");
  },
};
