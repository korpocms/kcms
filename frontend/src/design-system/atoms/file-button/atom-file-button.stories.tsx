import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomFileButton } from "./atom-file-button.tsx";

const meta = {
  title: "Atoms/FileButton",
  component: AtomFileButton,
} satisfies Meta<typeof AtomFileButton>;

export default meta;

type Story = StoryObj<typeof AtomFileButton>;

const onSelect = fn();

export const Default: Story = {
  args: {
    label: "Foto hochladen",
    appearance: "secondary",
    multiple: false,
    onSelect,
  },
  play: async ({ canvas }) => {
    const [field] = canvas.getAllByLabelText("Foto hochladen");
    await expect(field).toHaveAttribute(
      "accept",
      "image/jpeg,image/png,image/webp",
    );
    await userEvent.upload(
      field as HTMLElement,
      new File(["x"], "foto.png", { type: "image/png" }),
    );
    await expect(onSelect).toHaveBeenCalledTimes(1);
  },
};

const onSelectFiles = fn();

export const Multiple: Story = {
  args: {
    label: "Dateien auswählen",
    accept: "application/pdf,image/*",
    multiple: true,
    onSelectFiles,
  },
  play: async ({ canvas }) => {
    const [field] = canvas.getAllByLabelText("Dateien auswählen");
    await expect(field).toHaveAttribute("multiple");
    await userEvent.upload(field as HTMLElement, [
      new File(["a"], "programm.pdf", { type: "application/pdf" }),
      new File(["b"], "plakat.png", { type: "image/png" }),
    ]);
    await expect(onSelectFiles).toHaveBeenCalledTimes(1);
    await expect(onSelectFiles.mock.calls[0]?.[0]).toHaveLength(2);
  },
};

export const Inline: Story = {
  args: {
    label: "auswählen",
    appearance: "inline",
    multiple: true,
    onSelectFiles: fn(),
  },
};

export const Disabled: Story = {
  args: {
    label: "Foto hochladen",
    isDisabled: true,
    multiple: false,
    onSelect: fn(),
  },
  play: async ({ canvas }) => {
    const [field] = canvas.getAllByLabelText("Foto hochladen");
    await expect(field).toBeDisabled();
  },
};

export const InlineDisabled: Story = {
  args: {
    label: "auswählen",
    appearance: "inline",
    isDisabled: true,
    multiple: true,
    onSelectFiles: fn(),
  },
};
