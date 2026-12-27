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
    appearance: "primary",
    width: "narrow",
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

export const Secondary: Story = {
  args: { appearance: "secondary" },
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Entscheiden" });
    await expect(trigger).toBeVisible();
  },
};

// A control off its default value: the secondary look, tinted.
export const Changed: Story = {
  args: { appearance: "changed", label: "Letzte 3 Stunden" },
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", {
      name: "Letzte 3 Stunden",
    });
    await userEvent.click(trigger);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
  },
};

// The button shows a value; the panel is named for what it changes.
export const WithPanelLabel: Story = {
  args: {
    appearance: "secondary",
    label: "Letzte 7 Tage",
    panelLabel: "Zeitraum",
    isOpen: true,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const panels = await body.findAllByRole("dialog", { name: "Zeitraum" });
    await expect(panels.length).toBeGreaterThan(0);
  },
};

// As wide as a menu of rows, such as the filter menu.
export const Menu: Story = {
  args: {
    appearance: "secondary",
    width: "menu",
    isOpen: true,
    children: "Status, Gruppieren und Sortieren als Zeilen",
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const panel of await body.findAllByRole("dialog", {
      name: "Entscheiden",
    })) {
      await expect(panel).toHaveTextContent("Status");
    }
  },
};

// Room for two columns; on a phone the panel spans the screen.
export const Wide: Story = {
  args: {
    appearance: "secondary",
    width: "wide",
    isOpen: true,
    children: "Schnellauswahl und genauer Zeitraum nebeneinander",
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const panel of await body.findAllByRole("dialog", {
      name: "Entscheiden",
    })) {
      await expect(panel).toHaveTextContent("Schnellauswahl");
    }
  },
};
