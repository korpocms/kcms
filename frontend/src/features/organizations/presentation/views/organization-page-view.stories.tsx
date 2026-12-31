import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import {
  type OrganizationPageItem,
  type OrganizationPageLink,
  OrganizationPageView,
} from "./organization-page-view";

const link = (
  id: string,
  name: string,
  city: string,
  type: string | null = "KStV",
): OrganizationPageLink => ({
  id,
  href: `#${id}`,
  type: type === null ? { kind: "empty" } : { kind: "text", text: type },
  name,
  city,
});

const askania: OrganizationPageItem = {
  name: "Askania-Burgundia",
  type: { kind: "text", text: "KStV" },
  abbreviation: { kind: "text", text: "Ask-Bg" },
  city: "Bonn",
  umbrella: { kind: "numbered", umbrella: "KV", number: "87" },
  status: "active",
  founded: { kind: "text", text: "06.12.1853" },
  website: {
    kind: "link",
    text: "askania-burgundia.example",
    href: "https://askania-burgundia.example",
  },
  colours: {
    kind: "band",
    parts: [
      { units: 1, colour: "#C0C4CA" },
      { units: 4, colour: "#FFFFFF" },
      { units: 9.5, colour: "#1E7B34" },
      { units: 9.5, colour: "#1C1B1F" },
      { units: 4, colour: "#FFFFFF" },
      { units: 1, colour: "#C0C4CA" },
    ],
    text: "Grün-Schwarz auf weißem Grund mit silberner Perkussion",
  },
  contact: {
    kind: "shown",
    addressExtra: { kind: "text", text: "c/o Haus Askania" },
    street: { kind: "text", text: "Musterstraße 12" },
    place: { kind: "text", text: "53113 Bonn" },
    phone: { kind: "link", text: "0228 123456", href: "tel:0228123456" },
    email: {
      kind: "link",
      text: "senior@askania-burgundia.example",
      href: "mailto:senior@askania-burgundia.example",
    },
  },
  mother: [link("rheno-palatia", "Rheno-Palatia", "Köln")],
  mergedInto: [],
  daughters: [
    link("hasso-borussia", "Hasso-Borussia", "Marburg"),
    link("guestphalia-muenster", "Guestphalia", "Münster", "AV"),
  ],
  mergedFrom: [link("guestphalia", "Guestphalia", "Bonn")],
  motto: { kind: "text", text: "In necessariis unitas" },
  colourVerse: {
    kind: "text",
    text: "Grün ist die Hoffnung,\nSchwarz ist die Treue,\nWeiß ist der Grund.",
  },
  anthem: { kind: "text", text: "Wir halten fest\nund treu zusammen." },
  foxVerse: { kind: "text", text: "Fuchs, du hast die Farben\ngewählt." },
};

const meta = preview.meta({
  title: "Features/Organizations/OrganizationPage",
  component: OrganizationPageView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: { kind: "loaded", organization: askania },
    sections: null,
    onBack: fn(),
  },
});

/** Everything, with the contact details for a user who may see them. */
export const WithContacts = meta.story({
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getAllByRole("heading", {
        level: 1,
        name: "KStV Askania-Burgundia",
      })[0],
    ).toBeVisible();
    for (const text of [
      "Ask-Bg · Bonn",
      "KV · Nr. 87",
      "06.12.1853",
      "Grün-Schwarz auf weißem Grund mit silberner Perkussion",
      "c/o Haus Askania",
      "53113 Bonn",
      "In necessariis unitas",
    ]) {
      await expect(canvas.getAllByText(text)[0]).toBeVisible();
    }
    const [mail] = canvas.getAllByRole("link", {
      name: "senior@askania-burgundia.example",
    });
    await expect(mail).toHaveAttribute(
      "href",
      "mailto:senior@askania-burgundia.example",
    );
    const [website] = canvas.getAllByRole("link", {
      name: "askania-burgundia.example",
    });
    await expect(website).toHaveAttribute("target", "_blank");
    await expect(
      canvas.getAllByRole("link", { name: "KStV Rheno-Palatia · Köln" })[0],
    ).toHaveAttribute("href", "#rheno-palatia");
    await expect(
      canvas.getAllByRole("link", { name: "AV Guestphalia · Münster" })[0],
    ).toBeVisible();
    await expect(canvas.queryAllByText("aktiv", { exact: true })).toHaveLength(
      2,
    );

    const [anthem] = canvas.getAllByRole("button", { name: "Bundeslied" });
    await expect(anthem).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(anthem);
    await expect(anthem).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(
      canvas.getAllByRole("button", { name: "Korporationsverzeichnis" })[0],
    );
    await expect(args.onBack).toHaveBeenCalled();
  },
});

/** A user who may see the register but not its contact details. */
export const WithoutContacts = meta.story({
  args: {
    state: {
      kind: "loaded",
      organization: { ...askania, contact: { kind: "hidden" } },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText("Kontakt")).toHaveLength(0);
    await expect(canvas.queryAllByText("c/o Haus Askania")).toHaveLength(0);
  },
});

/** An Ortszirkel: no colours, no history, no Wahlspruch, no songs. */
export const Ortszirkel = meta.story({
  args: {
    state: {
      kind: "loaded",
      organization: {
        ...askania,
        name: "Kleeblatt",
        type: { kind: "text", text: "Ortszirkel" },
        abbreviation: { kind: "empty" },
        umbrella: { kind: "none" },
        founded: { kind: "empty" },
        website: { kind: "empty" },
        colours: { kind: "none" },
        contact: {
          kind: "shown",
          addressExtra: { kind: "text", text: "c/o Jan Beispiel" },
          street: { kind: "empty" },
          place: { kind: "text", text: "Bonn" },
          phone: { kind: "empty" },
          email: { kind: "empty" },
        },
        mother: [],
        daughters: [],
        mergedFrom: [],
        motto: { kind: "empty" },
        colourVerse: { kind: "empty" },
        anthem: { kind: "empty" },
        foxVerse: { kind: "empty" },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Keine Farben")[0]).toBeVisible();
    await expect(canvas.queryAllByText("Geschichte")).toHaveLength(0);
    await expect(canvas.queryAllByText("Wahlspruch und Lieder")).toHaveLength(
      0,
    );
    await expect(canvas.queryAllByText("Kürzel")).toHaveLength(0);
  },
});

/** An organization that merged into another one. */
export const Merged = meta.story({
  args: {
    state: {
      kind: "loaded",
      organization: {
        ...askania,
        name: "Guestphalia",
        abbreviation: { kind: "text", text: "Gu" },
        status: "merged",
        founded: { kind: "text", text: "1901" },
        contact: { kind: "hidden" },
        mother: [],
        mergedInto: [link("askania", "Askania-Burgundia", "Bonn")],
        daughters: [],
        mergedFrom: [],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("fusioniert")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "KStV Askania-Burgundia · Bonn" })[0],
    ).toHaveAttribute("href", "#askania");
  },
});

/** The sections of other features follow the page's own. */
export const WithFurtherSection = meta.story({
  args: {
    sections: (
      <OrgDataSection
        title="Weiterer Abschnitt"
        rows={[{ label: "Aus", value: "einem anderen Bereich" }]}
      />
    ),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 2 }).at(-1),
    ).toHaveTextContent("Weiterer Abschnitt");
  },
});

export const Loading = meta.story({ args: { state: { kind: "loading" } } });

export const Unknown = meta.story({
  args: { state: { kind: "unknown" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", {
        level: 1,
        name: "Korporation nicht gefunden",
      })[0],
    ).toBeVisible();
  },
});

export const Failed = meta.story({
  args: { state: { kind: "failed" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Korporation konnte nicht geladen werden.")[0],
    ).toBeVisible();
  },
});
