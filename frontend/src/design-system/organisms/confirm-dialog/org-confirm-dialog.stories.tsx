import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { OrgConfirmDialog } from "./org-confirm-dialog.tsx";

const meta = {
  title: "Organisms/ConfirmDialog",
  component: OrgConfirmDialog,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    isOpen: true,
    title: "Mitglied löschen?",
    description:
      "Max Muster wird mit allen Daten gelöscht. Das lässt sich nicht rückgängig machen.",
    confirmLabel: "Löschen",
    cancelLabel: "Abbrechen",
    onConfirm: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof OrgConfirmDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Enabled: Story = {
  args: { confirmState: "enabled", tone: "danger" },
  play: async ({ args, canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const body = within(document.body);
    // Cancel has the focus, so Enter cancels instead of deleting.
    const cancels = body.getAllByRole("button", { name: "Abbrechen" });
    await waitFor(() => expect(cancels).toContain(document.activeElement));
    await userEvent.keyboard("{Enter}");
    await expect(args.onClose).toHaveBeenCalledTimes(1);
    await expect(args.onConfirm).not.toHaveBeenCalled();
    const [confirm] = body.getAllByRole("button", { name: "Löschen" });
    await userEvent.click(confirm);
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
  },
};

export const Disabled: Story = {
  args: { confirmState: "disabled" },
};

export const Pending: Story = {
  args: { confirmState: "pending" },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [confirm] = body.getAllByRole("button", { name: "Löschen" });
    await expect(confirm).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(confirm);
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

export const FactWithLink: Story = {
  args: {
    tone: "primary",
    title: "Vorlage übernehmen?",
    description: "Die Vorlage ersetzt den bisherigen Text.",
    facts: [
      { label: "Vorlage", value: "Einladung" },
      { label: "Text", value: "Vorlage ansehen", href: "#template" },
    ],
    confirmLabel: "Übernehmen",
  },
  play: async ({ args, canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const body = within(document.body);
    // Cancel has the focus, not the link before it.
    const cancels = body.getAllByRole("button", { name: "Abbrechen" });
    await waitFor(() => expect(cancels).toContain(document.activeElement));
    const [link] = body.getAllByRole("link", { name: /Vorlage ansehen/ });
    await expect(link).toHaveAttribute("href", "#template");
    await expect(link).toHaveAttribute("target", "_blank");
    // The click also hides the focus ring, whatever story ran before.
    const [confirm] = body.getAllByRole("button", { name: "Übernehmen" });
    await userEvent.click(confirm);
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
  },
};

export const Primary: Story = {
  args: {
    tone: "primary",
    title: "Nachricht senden?",
    description: "Die Nachricht geht an 42 Empfänger.",
    facts: [
      { label: "Von", value: "Vorstand <vorstand@example.org>" },
      { label: "Antwort", value: "senior@example.org" },
      { label: "Betreff", value: "Einladung zum Stiftungsfest" },
      { label: "Dateien", value: "Programm.pdf, Anfahrt.pdf" },
    ],
    confirmLabel: "Senden",
  },
  play: async ({ args, canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const body = within(document.body);
    // Cancel has the focus in this tone too.
    const cancels = body.getAllByRole("button", { name: "Abbrechen" });
    await waitFor(() => expect(cancels).toContain(document.activeElement));
    const [subject] = body.getAllByText("Einladung zum Stiftungsfest");
    await expect(subject).toBeVisible();
    const [confirm] = body.getAllByRole("button", { name: "Senden" });
    await userEvent.click(confirm);
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
  },
};
