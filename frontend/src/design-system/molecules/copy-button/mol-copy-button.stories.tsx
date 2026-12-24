import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { MolCopyButton } from "./mol-copy-button.tsx";

const CONTEXT = JSON.stringify(
  { route: "/api/members", method: "GET", status: 403 },
  null,
  2,
);

const meta = {
  title: "Molecules/CopyButton",
  component: MolCopyButton,
  args: {
    text: CONTEXT,
    copyLabel: "JSON kopieren",
    copiedLabel: "Kopiert",
    failedLabel: "Kopieren nicht möglich",
  },
} satisfies Meta<typeof MolCopyButton>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Replaces the browser's clipboard for one story.
 */
function mockClipboard(
  writeText: (text: string) => Promise<void>,
): typeof writeText {
  const mock = fn(writeText);
  Object.defineProperty(navigator.clipboard, "writeText", {
    value: mock,
    configurable: true,
  });
  return mock;
}

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "JSON kopieren" }),
    ).toHaveLength(2);
    for (const status of canvas.getAllByRole("status")) {
      await expect(status).toHaveTextContent("");
    }
  },
};

/**
 * Copies the whole text, line breaks included, shows and announces the
 * success, and offers to copy again after a moment.
 */
export const Copied: Story = {
  play: async ({ canvas }) => {
    const writeText = mockClipboard(async () => undefined);
    const [button] = canvas.getAllByRole("button", { name: "JSON kopieren" });
    const [status] = canvas.getAllByRole("status");
    await userEvent.click(button);
    await expect(writeText).toHaveBeenCalledWith(CONTEXT);
    await waitFor(() => expect(button).toHaveTextContent("Kopiert"));
    await expect(status).toHaveTextContent("Kopiert");
    await waitFor(() => expect(button).toHaveTextContent("JSON kopieren"), {
      timeout: 5000,
    });
    await expect(status).toHaveTextContent("");
  },
};

/**
 * A browser that refuses the clipboard shows and announces the failure
 * instead of throwing.
 */
export const Refused: Story = {
  play: async ({ canvas }) => {
    mockClipboard(async () => {
      throw new DOMException("Write permission denied.", "NotAllowedError");
    });
    const [button] = canvas.getAllByRole("button", { name: "JSON kopieren" });
    const [status] = canvas.getAllByRole("status");
    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveTextContent("Kopieren nicht möglich"),
    );
    await expect(status).toHaveTextContent("Kopieren nicht möglich");
    await waitFor(() => expect(button).toHaveTextContent("JSON kopieren"), {
      timeout: 5000,
    });
  },
};
