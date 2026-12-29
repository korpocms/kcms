import { glyphs } from "../../design-system/icons/glyphs.ts";
import { MolSearchTrigger } from "../../design-system/molecules/search-trigger/mol-search-trigger.tsx";
import { OrgEmptyState } from "../../design-system/organisms/empty-state/org-empty-state.tsx";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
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
    brandName: "KCMS",
    userName: "Anna Schmidt",
    callName: "Anni",
    navigation: [
      {
        label: "Übersicht",
        href: "#uebersicht",
        glyph: glyphs.home,
        isCurrent: true,
      },
      {
        label: "Personen",
        href: "#personen",
        glyph: glyphs.people,
        isCurrent: false,
      },
    ],
    onProfile: fn(),
    onSettings: fn(),
    onSignOut: fn(),
    transferNotice: "hidden",
    search: (
      <MolSearchTrigger
        label="Suchen"
        shortcutLabel={{ apple: "⌘K", other: "Strg+K" }}
        onPress={fn()}
      />
    ),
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
      within(menu).getByRole("menuitem", { name: "Abmelden" }),
    );
    await expect(args.onSignOut).toHaveBeenCalledTimes(1);
    account.blur();
  },
});

export const ManyEntries = meta.story({
  args: {
    userName: "Maximilian von Hohenstein-Waldburg",
    callName: "Maximilian von Hohenstein-Waldburg",
    navigation: [
      {
        label: "Übersicht",
        href: "#uebersicht",
        glyph: glyphs.home,
        isCurrent: false,
      },
      {
        label: "Personen",
        href: "#personen",
        glyph: glyphs.people,
        isCurrent: false,
      },
      {
        label: "Veranstaltungen",
        href: "#veranstaltungen",
        glyph: glyphs.calendar,
        isCurrent: true,
      },
      {
        label: "Verwaltung",
        glyph: glyphs.briefcase,
        badge: 3,
        badgeLabel: "Verwaltung, 3 offene Registrierungen",
        items: [
          { label: "Mitglieder", href: "#mitglieder", isCurrent: false },
          {
            label: "Registrierungen",
            href: "#registrierungen",
            badge: 3,
            badgeLabel: "Registrierungen, 3 offene Registrierungen",
            isCurrent: false,
          },
        ],
      },
    ],
    menuBadgeLabel: "Menü, 3 offene Registrierungen",
  },
});

const transferNotice = "Dateien werden übertragen, anderes wartet.";

// An upload or a download keeps the page waiting: the notice lies over the
// page, away from the progress of the uploads in the bottom corner, and a
// press goes through it.
export const TransferNotice = meta.story({
  args: { transferNotice: "shown" },
  play: async ({ canvas }) => {
    for (const region of canvas.getAllByRole("status")) {
      await expect(region).toHaveTextContent(transferNotice);
      await expect(region).toHaveStyle({
        position: "fixed",
        pointerEvents: "none",
      });
    }
  },
});

const longAssociationName =
  "Akademische Verbindung Stiftungsfest der Aktivitas zu Musterstadt";

// A long name of the association ends in an ellipsis instead of pushing
// the navigation aside.
export const LongAssociationName = meta.story({
  args: { brandName: longAssociationName },
  play: async ({ canvas }) => {
    const shown = canvas
      .getAllByText(longAssociationName)
      .filter((element) => element.clientWidth > 0);
    await expect(shown.length).toBeGreaterThan(0);
    for (const element of shown) {
      await expect(element).toHaveStyle({ textOverflow: "ellipsis" });
      await expect(element.scrollWidth).toBeGreaterThan(element.clientWidth);
    }
  },
});

// On a phone the navigation and the account sit in the menu of the top
// bar. Choosing the profile there closes the menu, because the profile
// opens inside the app.
export const PhoneMenu = meta.story({
  args: { menuBadgeLabel: "Menü, 3 offene Registrierungen" },
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ args, canvas, canvasElement }) => {
    for (const list of canvas.queryAllByRole("list", { name: "Bereiche" })) {
      await expect(list).not.toBeVisible();
    }
    const [trigger] = canvas.getAllByRole("button", {
      name: "Menü, 3 offene Registrierungen",
    });
    await expect(trigger).toBeVisible();
    await userEvent.click(trigger);
    const body = within(canvasElement.ownerDocument.body);
    const menu = await body.findByRole("dialog", { name: "Menü" });
    await waitFor(() => expect(menu).toBeVisible());
    const inMenu = within(menu);
    await expect(inMenu.getByRole("list", { name: "Bereiche" })).toBeVisible();
    await userEvent.click(inMenu.getByRole("button", { name: /Anni/ }));
    const accountMenu = await screen.findByRole("menu");
    await userEvent.click(
      within(accountMenu).getByRole("menuitem", { name: "Mein Profil" }),
    );
    await expect(args.onProfile).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(body.queryByRole("dialog", { name: "Menü" })).toBeNull(),
    );
  },
});
