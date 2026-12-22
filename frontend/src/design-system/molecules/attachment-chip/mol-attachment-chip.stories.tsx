import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolAttachmentChip } from "./mol-attachment-chip.tsx";

const meta = {
  title: "Molecules/AttachmentChip",
  component: MolAttachmentChip,
  args: {
    name: "Programm.pdf",
    size: "240 KB",
    removeLabel: "Programm.pdf entfernen",
    onRemove: fn(),
  },
} satisfies Meta<typeof MolAttachmentChip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", {
      name: "Programm.pdf entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemove).toHaveBeenCalledTimes(1);
  },
};

export const LongName: Story = {
  args: {
    name: "Einladung zum Stiftungsfest mit Festprogramm, Anfahrtsbeschreibung, Übernachtungsmöglichkeiten, Kneipenplan und Anmeldeformular für alle Bundesbrüder.pdf",
    removeLabel:
      "Einladung zum Stiftungsfest mit Festprogramm, Anfahrtsbeschreibung, Übernachtungsmöglichkeiten, Kneipenplan und Anmeldeformular für alle Bundesbrüder.pdf entfernen",
  },
  play: async ({ canvas }) => {
    const [name] = canvas.getAllByTitle(
      "Einladung zum Stiftungsfest mit Festprogramm, Anfahrtsbeschreibung, Übernachtungsmöglichkeiten, Kneipenplan und Anmeldeformular für alle Bundesbrüder.pdf",
    );
    await expect(name).toBeInTheDocument();
  },
};

export const NotRemovable: Story = {
  args: { onRemove: undefined },
  play: async ({ canvas }) => {
    for (const remove of canvas.getAllByRole("button")) {
      await expect(remove).toBeDisabled();
    }
  },
};
