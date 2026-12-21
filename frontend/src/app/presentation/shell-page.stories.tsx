import { glyphs } from "../../design-system/icons/glyphs.ts";
import { OrgEmptyState } from "../../design-system/organisms/empty-state/org-empty-state.tsx";
import { expect, fn, userEvent } from "storybook/test";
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
    navigation: [{ label: "Übersicht", href: "#uebersicht", isCurrent: true }],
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
    for (const name of canvas.getAllByText("Anna Schmidt")) {
      await expect(name).toBeVisible();
    }
    const [signOut] = canvas.getAllByRole("button", { name: "Abmelden" });
    await userEvent.click(signOut);
    await expect(args.onSignOut).toHaveBeenCalledTimes(1);
    signOut.blur();
  },
});

export const ManyEntries = meta.story({
  args: {
    userName: "Maximilian von Hohenstein-Waldburg",
    navigation: [
      { label: "Übersicht", href: "#uebersicht", isCurrent: false },
      { label: "Termine", href: "#termine", isCurrent: true },
      { label: "Mitglieder", href: "#mitglieder", isCurrent: false },
      { label: "Seiten", href: "#seiten", isCurrent: false },
      { label: "Einstellungen", href: "#einstellungen", isCurrent: false },
    ],
  },
});
