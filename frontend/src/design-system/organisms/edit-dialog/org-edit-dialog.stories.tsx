import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { MolNotice } from "../../molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import { OrgEditDialog } from "./org-edit-dialog.tsx";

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
};
