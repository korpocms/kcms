import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { OrgProfileHeader } from "./org-profile-header.tsx";

const meta = {
  title: "Organisms/ProfileHeader",
  component: OrgProfileHeader,
  args: {
    name: "Moritz Fischer",
    nickname: "„Kiste“",
    badges: [
      { label: "Bursch", tone: "primary" },
      { label: "Consenior WS 2026/27", tone: "success" },
    ],
    links: [
      { label: "E-Mail schreiben", href: "mailto:moritz@example.org" },
      { label: "Anrufen", href: "tel:+491512345678" },
    ],
    pictureAction: { label: "Foto ändern", onPress: fn() },
    backAction: { label: "Zurück zu Personen", onPress: fn() },
    shareAction: { label: "Teilen", onPress: fn() },
  },
} satisfies Meta<typeof OrgProfileHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Complete: Story = {
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Moritz Fischer" })[0],
    ).toBeVisible();
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Teilen",
      })[0] as HTMLElement,
    );
    await expect(args.shareAction?.onPress).toHaveBeenCalledTimes(1);
  },
};

export const Minimal: Story = {
  args: {
    nickname: undefined,
    badges: [],
    links: [],
    pictureAction: undefined,
    backAction: undefined,
    shareAction: undefined,
  },
};
