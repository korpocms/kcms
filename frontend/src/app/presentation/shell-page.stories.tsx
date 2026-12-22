import { glyphs } from "../../design-system/icons/glyphs.ts";
import { OrgEmptyState } from "../../design-system/organisms/empty-state/org-empty-state.tsx";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { ShellPage } from "./shell-page";

const meta = preview.meta({
  title: "Pages/Shell",
  component: ShellPage,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    userName: "Anna Schmidt",
    callName: "Anni",
    navigation: [{ label: "Übersicht", href: "#uebersicht", isCurrent: true }],
    onProfile: fn(),
    onSettings: fn(),
    onSignOut: fn(),
    content: (
      <OrgEmptyState
        glyph={glyphs.check}
        title="Willkommen, Anna Schmidt"
        message="Hier erscheinen bald die Bereiche deiner Verbindung."
      />
    ),
  },
});

export const SignedIn = meta.story({
  play: async ({ args, canvas }) => {
    for (const list of canvas.getAllByRole("list", { name: "Bereiche" })) {
      await expect(list).toBeVisible();
    }
    for (const name of canvas.getAllByText("Anni")) {
      await expect(name).toBeVisible();
    }
    const [account] = canvas.getAllByRole("button", { name: /Anni/ });
    await userEvent.click(account);
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Mein Profil" }),
    );
    await expect(args.onProfile).toHaveBeenCalledTimes(1);
    const [signOut] = canvas.getAllByRole("button", { name: "Abmelden" });
    await userEvent.click(signOut);
    await expect(args.onSignOut).toHaveBeenCalledTimes(1);
    signOut.blur();
  },
});

export const ManyEntries = meta.story({
  args: {
    userName: "Maximilian von Hohenstein-Waldburg",
    callName: "Maximilian von Hohenstein-Waldburg",
    navigation: [
      { label: "Übersicht", href: "#uebersicht", isCurrent: false },
      { label: "Termine", href: "#termine", isCurrent: true },
      { label: "Mitglieder", href: "#mitglieder", isCurrent: false },
      { label: "Seiten", href: "#seiten", isCurrent: false },
    ],
  },
});
