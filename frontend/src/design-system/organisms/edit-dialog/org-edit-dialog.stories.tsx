import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { MolNotice } from "../../molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import { OrgEditDialog } from "./org-edit-dialog.tsx";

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
];

const meta = {
  title: "Organisms/EditDialog",
  component: OrgEditDialog,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    isOpen: true,
    title: "Kartellverband bearbeiten",
    fields: (
      <MolTextField
        label="KV-Nummer"
        value="A123"
        onChange={fn()}
        hint="Ein Großbuchstabe und eine Zahl mit 1 bis 4 Ziffern."
      />
    ),
    submitLabel: "Speichern",
    cancelLabel: "Abbrechen",
    onSubmit: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof OrgEditDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Enabled: Story = {
  args: { submitState: "enabled" },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [save] = body.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save);
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    const [cancel] = body.getAllByRole("button", { name: "Abbrechen" });
    await userEvent.click(cancel);
    await expect(args.onClose).toHaveBeenCalled();
  },
};

export const Disabled: Story = {
  args: { submitState: "disabled" },
};

export const Pending: Story = {
  args: {
    submitState: "pending",
    notice: (
      <MolNotice tone="danger" text="Die KV-Nummer ist schon vergeben." />
    ),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const save of body.getAllByRole("button", { name: "Speichern" })) {
      await expect(save).toHaveAttribute("aria-disabled", "true");
    }
    for (const field of body.getAllByRole("textbox", { name: "KV-Nummer" })) {
      await expect(field).toHaveValue("A123");
    }
  },
};

export const Dialog: Story = {
  args: {
    presentation: "dialog",
    description: "Die Nummer erscheint in der Mitgliederliste.",
  },
};

export const SidePanel: Story = {
  args: {
    presentation: "side-panel",
    title: "Mitglied bearbeiten",
    description: "Stammdaten und Anschrift des Mitglieds.",
    fields: LONG_FORM.map((label) => (
      <MolTextField key={label} label={label} value="" onChange={fn()} />
    )),
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The footer stays in view while the fields scroll.
    for (const save of body.getAllByRole("button", { name: "Speichern" })) {
      // The overlay fades in, so wait for the enter animation.
      await waitFor(() => expect(save).toBeVisible());
    }
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalled();
  },
};

export const WithDelete: Story = {
  args: { deleteAction: { label: "Löschen", onPress: fn() } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // Each theme copy holds a dialog; only the topmost one takes input.
    const remove = body.getAllByRole("button", { name: "Löschen" }).at(-1);
    await userEvent.click(remove as HTMLElement);
    await expect(args.deleteAction?.onPress).toHaveBeenCalledTimes(1);
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const WithDeletePending: Story = {
  args: {
    submitState: "pending",
    deleteAction: { label: "Löschen", onPress: fn() },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const remove of body.getAllByRole("button", { name: "Löschen" })) {
      await expect(remove).toBeDisabled();
    }
  },
};
