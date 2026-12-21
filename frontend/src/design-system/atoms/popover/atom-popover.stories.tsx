import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomPopover } from "./atom-popover.tsx";

const meta = {
  title: "Atoms/Popover",
  component: AtomPopover,
  args: {
    label: "Entscheiden",
    glyph: glyphs.check,
    isOpen: false,
    onOpenChange: fn(),
    children: "Inhalt des Panels",
  },
} satisfies Meta<typeof AtomPopover>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Entscheiden" });
    await userEvent.click(trigger);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
  },
};

export const Open: Story = {
  args: { isOpen: true },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const panel of await body.findAllByRole("dialog", {
      name: "Entscheiden",
    })) {
      await expect(panel).toHaveTextContent("Inhalt des Panels");
    }
    await userEvent.keyboard("{Escape}");
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
  },
};
