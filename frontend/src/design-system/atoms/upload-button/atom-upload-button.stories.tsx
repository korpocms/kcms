import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomUploadButton } from "./atom-upload-button.tsx";

const meta = {
  title: "Atoms/UploadButton",
  component: AtomUploadButton,
  args: { label: "Foto hochladen", onSelect: fn() },
} satisfies Meta<typeof AtomUploadButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByLabelText("Foto hochladen");
    await expect(field).toHaveAttribute(
      "accept",
      "image/jpeg,image/png,image/webp",
    );
    await userEvent.upload(
      field as HTMLElement,
      new File(["x"], "foto.png", { type: "image/png" }),
    );
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
  },
};

export const PrimaryAnyMultiple: Story = {
  args: {
    label: "Hochladen",
    appearance: "primary",
    accept: "any",
    isMultiple: true,
    state: "enabled",
  },
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByLabelText("Hochladen");
    await expect(field).not.toHaveAttribute("accept");
    await userEvent.upload(field as HTMLElement, [
      new File(["%PDF"], "Protokoll.pdf", { type: "application/pdf" }),
      new File(["x"], "Liste.xlsx"),
    ]);
    await expect(args.onSelect).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Protokoll.pdf" }),
      expect.objectContaining({ name: "Liste.xlsx" }),
    ]);
  },
};

export const Secondary: Story = {
  args: { label: "Hochladen", appearance: "secondary", accept: "images" },
};

export const Disabled: Story = {
  args: { label: "Hochladen", appearance: "primary", state: "disabled" },
  play: async ({ canvas }) => {
    for (const field of canvas.getAllByLabelText("Hochladen")) {
      await expect(field).toBeDisabled();
    }
  },
};

export const Multiple: Story = {
  args: {
    label: "Dateien auswählen",
    accept: "any",
    isMultiple: true,
  },
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByLabelText("Dateien auswählen");
    await expect(field).toHaveAttribute("multiple");
    await userEvent.upload(field as HTMLElement, [
      new File(["a"], "programm.pdf", { type: "application/pdf" }),
      new File(["b"], "plakat.png", { type: "image/png" }),
    ]);
    await expect(args.onSelect).toHaveBeenCalledWith([
      expect.objectContaining({ name: "programm.pdf" }),
      expect.objectContaining({ name: "plakat.png" }),
    ]);
  },
};

export const Inline: Story = {
  args: { label: "auswählen", appearance: "inline", isMultiple: true },
};

export const SecondaryDisabled: Story = {
  args: { label: "Foto hochladen", state: "disabled" },
  play: async ({ canvas }) => {
    const [field] = canvas.getAllByLabelText("Foto hochladen");
    await expect(field).toBeDisabled();
  },
};

export const InlineDisabled: Story = {
  args: {
    label: "auswählen",
    appearance: "inline",
    isMultiple: true,
    state: "disabled",
  },
};
