import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { MolDropZone } from "./mol-drop-zone.tsx";

const meta = {
  title: "Molecules/DropZone",
  component: MolDropZone,
  args: {
    text: "Dateien hierher ziehen oder",
    pickLabel: "auswählen",
    dropText: "Loslassen zum Anhängen",
    limit: "höchstens 10 Dateien, zusammen 10 MB",
    accept: "application/pdf,image/*",
    onFiles: fn(),
  },
} satisfies Meta<typeof MolDropZone>;

export default meta;

type Story = StoryObj<typeof meta>;

function drag(type: string, target: Element, files: readonly File[]): void {
  const dataTransfer = new DataTransfer();
  for (const file of files) {
    dataTransfer.items.add(file);
  }
  target.dispatchEvent(
    new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
  );
}

const programme = new File(["a"], "programm.pdf", { type: "application/pdf" });

export const Idle: Story = {
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByLabelText("auswählen");
    await userEvent.upload(field as HTMLElement, [programme]);
    await expect(args.onFiles).toHaveBeenCalledWith([programme]);
  },
};

export const WithoutLimit: Story = {
  args: { limit: undefined },
};

export const DragOver: Story = {
  play: async ({ canvas }) => {
    // Both themes show the highlight.
    for (const text of canvas.getAllByText("Dateien hierher ziehen oder")) {
      drag("dragenter", text, [programme]);
    }
    await waitFor(() =>
      expect(canvas.getAllByText("Loslassen zum Anhängen")).toHaveLength(2),
    );
  },
};

export const Dropped: Story = {
  play: async ({ args, canvas }) => {
    const [text] = canvas.getAllByText("Dateien hierher ziehen oder");
    const zone = text as Element;
    drag("dragenter", zone, [programme]);
    drag("dragover", zone, [programme]);
    drag("drop", zone, [programme]);
    await expect(args.onFiles).toHaveBeenCalledTimes(1);
    await expect(
      canvas.queryByText("Loslassen zum Anhängen"),
    ).not.toBeInTheDocument();
  },
};

export const Disabled: Story = {
  args: { isDisabled: true },
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByLabelText("auswählen");
    await expect(field).toBeDisabled();
    const [text] = canvas.getAllByText("Dateien hierher ziehen oder");
    drag("dragenter", text as Element, [programme]);
    drag("drop", text as Element, [programme]);
    await expect(args.onFiles).not.toHaveBeenCalled();
    await expect(
      canvas.queryByText("Loslassen zum Anhängen"),
    ).not.toBeInTheDocument();
  },
};
