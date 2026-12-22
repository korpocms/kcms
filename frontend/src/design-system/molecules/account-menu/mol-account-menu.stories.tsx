import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { MolAccountMenu } from "./mol-account-menu.tsx";

const meta = {
  title: "Molecules/AccountMenu",
  component: MolAccountMenu,
  args: {
    name: "Anna Schmidt",
    title: "Anni",
    detail: "Profil und Einstellungen",
    label: "Konto",
    groups: [
      [
        { id: "profile", label: "Mein Profil", onAction: fn() },
        { id: "settings", label: "Einstellungen", onAction: fn() },
      ],
      [{ id: "sign-out", label: "Abmelden", onAction: fn() }],
    ],
  },
} satisfies Meta<typeof MolAccountMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithDetail: Story = {};

export const WithoutDetail: Story = {
  args: {
    detail: undefined,
    name: "Maximilian von Hohenstein-Waldburg",
    title: "Maximilian von Hohenstein-Waldburg",
  },
};

export const Open: Story = {
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: /Anni/ });
    await userEvent.click(trigger);
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Einstellungen" }),
    );
    await expect(args.groups[0]?.[1]?.onAction).toHaveBeenCalledTimes(1);
    // Opens again for the screenshot.
    await userEvent.click(trigger);
    await screen.findByRole("menu");
  },
};
