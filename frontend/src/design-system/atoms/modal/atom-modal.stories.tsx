import type { Meta, StoryObj } from "@storybook/react-vite";
import { TextField } from "react-aria-components";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AtomButton } from "../button/atom-button.tsx";
import { AtomInput } from "../input/atom-input.tsx";
import { AtomModal } from "./atom-modal.tsx";

const LONG_FORM = [
  "Vorname",
  "Nachname",
  "Biername",
  "Straße",
  "Postleitzahl",
  "Ort",
  "Telefon",
  "E-Mail-Adresse",
  "Studienfach",
  "Hochschule",
  "Geburtsdatum",
  "Geburtsort",
  "Eintrittsdatum",
  "Bundesbruder",
  "Bemerkung",
];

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
      // The overlay fades in, so wait for the enter animation.
      await waitFor(() => expect(dialog).toBeVisible());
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
      // The overlay fades in, so wait for the enter animation.
      await waitFor(() => expect(dialog).toBeVisible());
    }
  },
};

export const SidePanel: Story = {
  args: {
    presentation: "side-panel",
    // More fields than fit, so the body scrolls.
    children: LONG_FORM.map((label) => (
      <TextField key={label} aria-label={label}>
        <AtomInput />
      </TextField>
    )),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The footer stays in view while the long body scrolls.
    for (const button of body.getAllByRole("button", { name: "Schließen" })) {
      // The overlay fades in, so wait for the enter animation.
      await waitFor(() => expect(button).toBeVisible());
    }
  },
};

/** Nearly as large as the screen, such as for a photo. */
export const Media: Story = {
  args: {
    presentation: "media",
    title: "Foto 3 von 24",
    description: "Aufgenommen am 16. Januar 2027",
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const dialog of body.getAllByRole("dialog", {
      name: "Foto 3 von 24",
    })) {
      // The overlay fades in, so wait for the enter animation.
      await waitFor(() => expect(dialog).toBeVisible());
    }
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalled();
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

/**
 * A side panel that takes dropped files: while files are dragged over
 * it, a layer covers it with its label; a drop hands them on.
 */
export const DropTarget: Story = {
  args: {
    presentation: "side-panel",
    title: "Fotos hochladen",
    description: "Zieh Fotos in diese Leiste oder wähle sie aus.",
    dropTarget: { label: "Zum Hinzufügen loslassen", onDrop: fn() },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File(["x"], "IMG_3010.jpg", { type: "image/jpeg" }),
    );
    // Every copy of the story is dragged over, so each shows the layer.
    const drag = (type: string) => {
      for (const panel of body.getAllByRole("dialog")) {
        panel.querySelector("h2")?.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            dataTransfer,
          }),
        );
      }
    };
    drag("dragenter");
    drag("drop");
    await expect(args.dropTarget?.onDrop).toHaveBeenCalled();
    drag("dragenter");
    await waitFor(() =>
      expect(body.getAllByText("Zum Hinzufügen loslassen")).not.toHaveLength(0),
    );
  },
};
