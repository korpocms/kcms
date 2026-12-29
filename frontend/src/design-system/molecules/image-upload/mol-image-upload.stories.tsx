import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolImageUpload } from "./mol-image-upload.tsx";

/** A logo drawn for the stories, wider than high, on a clear ground. */
const LOGO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Ccircle cx='100' cy='100' r='90' fill='%23264f8f'/%3E%3Ccircle cx='200' cy='100' r='90' fill='%23d9a520'/%3E%3C/svg%3E";

const meta = {
  title: "Molecules/ImageUpload",
  component: MolImageUpload,
  args: {
    picture: { src: LOGO, alt: "Aktuelles Logo" },
    emptyText: "Noch kein Logo.",
    uploadLabel: "Anderes Bild auswählen",
    state: "enabled",
    onSelect: fn(),
  },
} satisfies Meta<typeof MolImageUpload>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByLabelText("Anderes Bild auswählen");
    const file = new File(["png"], "logo.png", { type: "image/png" });
    await userEvent.upload(field as HTMLElement, file);
    await expect(args.onSelect).toHaveBeenCalledWith(file);
  },
};

/** A picture that can also be removed. */
export const Removable: Story = {
  args: {
    removal: { label: "Logo entfernen", state: "enabled", onRemove: fn() },
  },
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", { name: "Logo entfernen" });
    await userEvent.click(remove as HTMLElement);
    await expect(args.removal?.onRemove).toHaveBeenCalledOnce();
  },
};

/** Without a picture, the text says so. */
export const Empty: Story = {
  args: { picture: undefined, uploadLabel: "Bild auswählen" },
};

/** While a picture is sent, no other can be chosen. */
export const Disabled: Story = {
  args: { state: "disabled", uploadLabel: "Wird hochgeladen …" },
};

/** While the picture is removed, its button is busy. */
export const Removing: Story = {
  args: {
    state: "disabled",
    removal: { label: "Wird entfernt …", state: "pending", onRemove: fn() },
  },
};
