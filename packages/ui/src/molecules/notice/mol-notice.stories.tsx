import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MolNotice } from "./mol-notice.tsx";

const meta = {
  title: "Molecules/Notice",
  component: MolNotice,
  args: {
    text: "Die Änderungen wurden gespeichert.",
    tone: "info",
  },
} satisfies Meta<typeof MolNotice>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Info: Story = {
  args: { tone: "info" },
  play: async ({ canvas }) => {
    for (const status of canvas.getAllByRole("status")) {
      await expect(status).toHaveTextContent(
        "Die Änderungen wurden gespeichert.",
      );
    }
  },
};

export const Danger: Story = {
  args: {
    tone: "danger",
    text: "Das hat nicht geklappt. Bitte versuche es später erneut.",
  },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent(
        "Das hat nicht geklappt. Bitte versuche es später erneut.",
      );
    }
  },
};

export const LongText: Story = {
  args: {
    tone: "danger",
    text: "Zu viele fehlgeschlagene Versuche mit dieser Adresse oder von diesem Gerät. Bitte warte einen Moment und versuche es dann erneut.",
  },
};
