import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { MolCopyField } from "./mol-copy-field.tsx";

const LINK =
  "https://verein.example/app/password#q3Vh8m1lG0bR4xY7nT2pK9sW5cJ6dF1aE3uZ8oI4vNc";

const meta = {
  title: "Molecules/CopyField",
  component: MolCopyField,
  args: {
    label: "Link",
    value: LINK,
    copyLabel: "Kopieren",
    copiedLabel: "Kopiert",
  },
} satisfies Meta<typeof MolCopyField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("Link")) {
      await expect(input).toHaveValue(LINK);
      await expect(input).toHaveAttribute("readonly");
    }
  },
};

export const WithHint: Story = {
  args: {
    hint: "Gültig bis 29. Dezember 2026 um 14:05, nur einmal verwendbar.",
  },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("Link")) {
      await expect(input).toHaveAccessibleDescription(
        "Gültig bis 29. Dezember 2026 um 14:05, nur einmal verwendbar.",
      );
    }
  },
};

export const Copied: Story = {
  play: async ({ canvas }) => {
    const writeText = fn(async (_text: string) => undefined);
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: writeText,
      configurable: true,
    });
    const [button] = canvas.getAllByRole("button", { name: "Kopieren" });
    await userEvent.click(button);
    await expect(writeText).toHaveBeenCalledWith(LINK);
    await waitFor(() => expect(button).toHaveTextContent("Kopiert"));
  },
};
