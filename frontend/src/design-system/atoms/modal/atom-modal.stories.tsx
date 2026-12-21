import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { AtomModal } from "./atom-modal.tsx";

const meta = {
  title: "Atoms/Modal",
  component: AtomModal,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    isOpen: true,
    label: "Mitglied bearbeiten",
    onClose: fn(),
    children: "Inhalt des Dialogs",
  },
} satisfies Meta<typeof AtomModal>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Open: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const dialog of body.getAllByRole("dialog", {
      name: "Mitglied bearbeiten",
    })) {
      await expect(dialog).toBeVisible();
    }
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalled();
  },
};
