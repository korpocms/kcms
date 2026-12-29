import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { MolBrand } from "../../molecules/brand/mol-brand.tsx";
import { MolSearchTrigger } from "../../molecules/search-trigger/mol-search-trigger.tsx";
import { besideTheSidebar } from "../../tokens/media.ts";
import { MolTitleMessage } from "../../molecules/title-message/mol-title-message.tsx";
import { OrgNavigationList } from "../../organisms/navigation-list/org-navigation-list.tsx";
import { TemplateAppShell } from "./template-app-shell.tsx";

const meta = {
  title: "Templates/AppShell",
  component: TemplateAppShell,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    brand: <MolBrand name="Corps Beispiel" href="#uebersicht" detail="KCMS" />,
    navigation: (
      <OrgNavigationList
        label="Bereiche"
        items={[
          { label: "Übersicht", href: "#uebersicht", isCurrent: true },
          { label: "Termine", href: "#termine", isCurrent: false },
        ]}
      />
    ),
    actions: <AtomButton label="Abmelden" appearance="quiet" />,
    content: (
      <MolTitleMessage
        title="Noch keine Termine"
        message="Sobald ein Termin angelegt ist, erscheint er hier."
        titleElement="h1"
      />
    ),
    menu: {
      label: "Menü",
      closeLabel: "Menü schließen",
      isOpen: false,
      onOpenChange: fn(),
    },
  },
} satisfies Meta<typeof TemplateAppShell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithNavigation: Story = {
  play: async ({ canvas }) => {
    for (const list of canvas.getAllByRole("list", { name: "Bereiche" })) {
      await expect(list).toBeVisible();
    }
    for (const button of canvas.getAllByRole("button", { name: "Abmelden" })) {
      await expect(button).toBeVisible();
    }
    for (const heading of canvas.getAllByRole("heading", {
      name: "Noch keine Termine",
    })) {
      await expect(heading).toBeVisible();
    }
  },
};

// On a phone the top bar replaces the sidebar; its menu holds the
// search, the navigation, and the actions.
export const PhoneMenuOpen: Story = {
  args: {
    search: (
      <MolSearchTrigger
        label="Suchen"
        shortcutLabel={{ apple: "⌘K", other: "Strg K" }}
        onPress={fn()}
      />
    ),
    menu: {
      label: "Menü",
      closeLabel: "Menü schließen",
      badgeLabel: "Menü, 3 offene Registrierungen",
      isOpen: true,
      onOpenChange: fn(),
    },
  },
  globals: { viewport: { value: "mobile2", isRotated: false } },
  parameters: { overlay: true },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // Both themes open a menu; the one opened last holds the focus and
    // hides the other from assistive technology.
    const menu = (await body.findAllByRole("dialog", { name: "Menü" })).at(-1);
    if (menu === undefined) {
      throw new Error("The menu did not open.");
    }
    await waitFor(() => expect(menu).toBeVisible());
    const inMenu = within(menu);
    await expect(inMenu.getByRole("button", { name: "Suchen" })).toBeVisible();
    await expect(inMenu.getByRole("list", { name: "Bereiche" })).toBeVisible();
    await expect(
      inMenu.getByRole("button", { name: "Abmelden" }),
    ).toBeVisible();
    await expect(
      inMenu.getByRole("button", { name: "Menü schließen" }),
    ).toBeVisible();
    // Escape closes the menu without leaving the pointer over a control
    // in the screenshot.
    await userEvent.keyboard("{Escape}");
    await expect(args.menu.onOpenChange).toHaveBeenLastCalledWith(false);
  },
};

// A search sits between the name and the navigation, in the sidebar or
// in the opened menu. It is rendered once.
export const WithSearch: Story = {
  args: {
    search: (
      <MolSearchTrigger
        label="Suchen"
        shortcutLabel={{ apple: "⌘K", other: "Strg K" }}
        onPress={fn()}
      />
    ),
  },
  play: async ({ canvas }) => {
    // One trigger per theme: in the sidebar, or on a phone hidden in the
    // top bar, where it keeps its shortcut until the menu shows it.
    const buttons = canvas.getAllByRole("button", {
      name: "Suchen",
      hidden: true,
    });
    await expect(buttons).toHaveLength(2);
    const isBesideTheSidebar = window.matchMedia(besideTheSidebar).matches;
    for (const button of buttons) {
      if (isBesideTheSidebar) {
        await expect(button).toBeVisible();
      } else {
        await expect(button).not.toBeVisible();
      }
    }
  },
};

// The notice lies over the page, so nothing in it moves.
export const WithNotice: Story = {
  args: { notice: "Bitte warte kurz, die Seite lädt langsamer." },
  play: async ({ canvas }) => {
    for (const region of canvas.getAllByRole("status")) {
      await expect(region).toHaveTextContent(
        "Bitte warte kurz, die Seite lädt langsamer.",
      );
      await expect(region).toHaveStyle({ position: "fixed" });
    }
  },
};
