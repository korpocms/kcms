import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { AtomButton } from "../button/atom-button.tsx";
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
    title: "Mitglied bearbeiten",
    description: "Die Änderungen gelten ab sofort für alle Listen.",
    onClose: fn(),
    children: "Inhalt des Dialogs",
    footer: <AtomButton label="Schließen" appearance="secondary" />,
  },
} satisfies Meta<typeof AtomModal>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Dialog: Story = {
  args: { presentation: "dialog" },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const dialog of body.getAllByRole("dialog", {
      name: "Mitglied bearbeiten",
    })) {
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleDescription(
        "Die Änderungen gelten ab sofort für alle Listen.",
      );
    }
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalled();
  },
};

export const Alert: Story = {
  args: {
    presentation: "alert",
    title: "Mitglied löschen?",
    description: "Max Muster wird mit allen Daten gelöscht.",
    children: undefined,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const dialog of body.getAllByRole("alertdialog", {
      name: "Mitglied löschen?",
    })) {
      await expect(dialog).toBeVisible();
    }
  },
};

export const SidePanel: Story = {
  args: {
    presentation: "side-panel",
    children: "Ein langer Inhalt, der den Platz überschreitet. ".repeat(120),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The footer stays in view while the long body scrolls.
    for (const button of body.getAllByRole("button", { name: "Schließen" })) {
      await expect(button).toBeVisible();
    }
  },
};

export const WithoutDescription: Story = {
  args: { description: undefined },
};

export const Submit: Story = {
  args: {
    onSubmit: fn(),
    footer: <AtomButton label="Speichern" type="submit" />,
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [save] = body.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save);
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
};
