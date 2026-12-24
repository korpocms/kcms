import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolUploadArea } from "./mol-upload-area.tsx";

const meta = {
  title: "Molecules/UploadArea",
  component: MolUploadArea,
  args: {
    uploadLabel: "Hochladen",
    prompt: "Dateien hierher ziehen",
    dropPrompt: "Zum Hochladen loslassen",
    hint: "max. 64 MB pro Datei",
    disabledHint:
      "Nur Lesezugriff. Hochladen und Ändern ist hier nicht möglich.",
    uploadsLabel: "Uploads",
    state: "enabled",
    onAdd: fn(),
    actions: [{ label: "Neuer Ordner", onPress: fn() }],
    children: (
      <AtomText text="Hier steht der Inhalt des Ordners." font="body" />
    ),
  },
} satisfies Meta<typeof MolUploadArea>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Fires a drag event of the type with files of the names at the target,
 * as the browser does. fireEvent would replace the DataTransfer with an
 * empty one.
 */
function drag(
  target: Element,
  type: "dragenter" | "drop",
  ...names: readonly string[]
): void {
  const dataTransfer = new DataTransfer();
  for (const name of names) {
    dataTransfer.items.add(
      new File(["%PDF"], name, { type: "application/pdf" }),
    );
  }
  target.dispatchEvent(
    new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
  );
}

export const Idle: Story = {
  play: async ({ args, canvas }) => {
    for (const field of canvas.getAllByLabelText("Hochladen")) {
      await expect(field).toBeEnabled();
    }
    const [zone] = canvas.getAllByText("Hier steht der Inhalt des Ordners.");
    drag(zone, "dragenter", "Protokoll.pdf", "Kassenbericht.pdf");
    drag(zone, "drop", "Protokoll.pdf", "Kassenbericht.pdf");
    await expect(args.onAdd).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Protokoll.pdf" }),
      expect.objectContaining({ name: "Kassenbericht.pdf" }),
    ]);
    await expect(canvas.queryAllByText("Zum Hochladen loslassen")).toEqual([]);
  },
};

export const DragOver: Story = {
  play: async ({ canvas }) => {
    for (const zone of canvas.getAllByText(
      "Hier steht der Inhalt des Ordners.",
    )) {
      drag(zone, "dragenter", "Protokoll.pdf");
    }
    await expect(
      await canvas.findAllByText("Zum Hochladen loslassen"),
    ).toHaveLength(2);
  },
};

export const Disabled: Story = {
  args: { state: "disabled" },
  play: async ({ args, canvas }) => {
    for (const field of canvas.getAllByLabelText("Hochladen")) {
      await expect(field).toBeDisabled();
    }
    for (const button of canvas.getAllByRole("button", {
      name: "Neuer Ordner",
    })) {
      await expect(button).toBeDisabled();
    }
    const [zone] = canvas.getAllByText("Hier steht der Inhalt des Ordners.");
    drag(zone, "dragenter", "Protokoll.pdf");
    drag(zone, "drop", "Protokoll.pdf");
    await expect(args.onAdd).not.toHaveBeenCalled();
    await expect(
      canvas.getAllByText(
        "Nur Lesezugriff. Hochladen und Ändern ist hier nicht möglich.",
      ),
    ).toHaveLength(2);
  },
};

export const Uploading: Story = {
  args: {
    uploads: [
      {
        id: "1",
        name: "Bierrechnung_Januar.pdf",
        status: { kind: "done", text: "Hochgeladen" },
      },
      {
        id: "2",
        name: "Bestandsliste_Keller.xlsx",
        status: { kind: "sending", fraction: 0.4 },
      },
      {
        id: "3",
        name: "Strichliste_Vorlage.pdf",
        status: {
          kind: "failed",
          text: "Eine Datei mit diesem Namen gibt es hier schon.",
        },
      },
    ],
  },
  play: async ({ canvas }) => {
    for (const bar of canvas.getAllByRole("progressbar", {
      name: "Bestandsliste_Keller.xlsx",
    })) {
      await expect(bar).toHaveAttribute("value", "0.4");
    }
  },
};

/** Takes only pictures, such as photos for an album. */
export const Images: Story = {
  args: {
    accept: "images",
    prompt: "Fotos hierher ziehen",
    hint: "JPEG, PNG oder WebP",
    actions: [],
  },
  play: async ({ canvas }) => {
    for (const field of canvas.getAllByLabelText("Hochladen")) {
      await expect(field).toHaveAttribute(
        "accept",
        expect.stringMatching(/image\/jpeg/),
      );
    }
  },
};

/** Takes any file, the default. */
export const AnyType: Story = {
  args: { accept: "any" },
  play: async ({ canvas }) => {
    for (const field of canvas.getAllByLabelText("Hochladen")) {
      await expect(field).not.toHaveAttribute(
        "accept",
        expect.stringMatching(/image\/jpeg/),
      );
    }
  },
};
