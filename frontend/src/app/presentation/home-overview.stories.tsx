import { AtomToggleGroup } from "../../design-system/atoms/toggle-group/atom-toggle-group.tsx";
import { glyphs } from "../../design-system/icons/glyphs.ts";
import { expect, fn, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { HomeOverviewPage } from "./home-overview";
import type { OverviewCard } from "./use-home-overview";

/** A picture drawn for the story, a landscape in its own colours. */
function picture(sky: string, land: string): string {
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%23${sky}'/%3E%3Cpath d='M0 150 Q75 100 150 150 T300 140 V200 H0Z' fill='%23${land}'/%3E%3C/svg%3E`;
}

const event = (
  id: string,
  weekday: string,
  day: string,
  title: string,
  line: string,
) => ({ id, weekday, day, title, href: `#${id}`, lines: [line], badges: [] });

const CARDS: readonly OverviewCard[] = [
  {
    kind: "events",
    id: "events",
    entries: [
      event("stammtisch", "Fr.", "08.01.", "Stammtisch", "20:00 · Haus"),
      event(
        "kneipe",
        "Sa.",
        "16.01.",
        "Semesterantrittskneipe",
        "20:00 · Kneipsaal",
      ),
      event(
        "vortrag",
        "Fr.",
        "22.01.",
        "Vortrag: Bauhaus",
        "19:30 · Bibliothek",
      ),
      event("convent", "Mo.", "25.01.", "AHC", "ganztägig"),
      event("ball", "Sa.", "06.02.", "Winterball", "19:00 · Kurhaus"),
    ],
    notices: [],
    showAll: {
      label: "Alle anzeigen",
      accessibleLabel: "Alle anzeigen: Nächste Termine",
      href: "#termine",
    },
  },
  {
    kind: "tasks",
    id: "tasks",
    items: [
      {
        id: "requests",
        glyph: glyphs.userPlus,
        label: "Registrierungen freigeben",
        accessibleLabel: "Registrierungen freigeben: 2 offen",
        count: 2,
        action: { href: "#registrierungen" },
      },
      {
        id: "discharge",
        glyph: glyphs.shieldCheck,
        label: "Chargen dechargieren",
        accessibleLabel: "Chargen dechargieren: 3 offen",
        count: 3,
        detail: "SS 2026",
        action: { href: "#semester" },
      },
      {
        id: "photos",
        glyph: glyphs.images,
        label: "Veranstaltungen ohne Fotos",
        accessibleLabel: "Veranstaltungen ohne Fotos: 7",
        count: 7,
        action: { onPress: fn() },
      },
      {
        id: "confirm-address-0",
        glyph: glyphs.mapPinHouse,
        label: "Adresse bestätigen",
        accessibleLabel:
          "Adresse bestätigen: Hauptstraße 1, 12345 Musterstadt (Heimatanschrift)",
        detail: "Hauptstraße 1, 12345 Musterstadt (Heimatanschrift)",
        action: {
          label: "Bestätigen",
          onPress: fn(),
          alternative: { label: "Ändern", href: "#profil" },
        },
      },
      {
        id: "photo-missing",
        glyph: glyphs.camera,
        label: "Foto im Profil hochladen",
        accessibleLabel: "Foto im Profil hochladen",
        action: { href: "#profil" },
      },
    ],
    notices: [],
    showAll: {
      label: "Alle anzeigen",
      accessibleLabel: "Alle anzeigen: Zu erledigen",
      href: "#aufgaben",
    },
  },
  {
    kind: "birthdays",
    id: "birthdays",
    entries: [
      {
        id: "weber",
        weekday: "Sa.",
        day: "02.01.",
        title: "Jonas Weber",
        href: "#weber",
        lines: ["wird 30"],
      },
      {
        id: "brandt",
        weekday: "Do.",
        day: "14.01.",
        title: "Dr. Klaus Brandt",
        href: "#brandt",
        lines: ["wird 70"],
      },
    ],
    filter: "milestones",
    onFilterChange: fn(),
  },
  {
    kind: "jubilees",
    id: "jubilees",
    sections: [
      {
        id: "2026-10-01",
        title: "WS 2026/27",
        entries: [
          {
            id: "lang",
            weekday: "Sem.",
            day: "20.",
            title: "Martin Lang",
            href: "#lang",
            lines: [],
          },
          {
            id: "fischer",
            weekday: "Sem.",
            day: "10.",
            title: "Lea Fischer",
            href: "#fischer",
            lines: [],
          },
          {
            id: "becker",
            weekday: "Sem.",
            day: "5.",
            title: "Tim Becker",
            href: "#becker",
            lines: [],
          },
        ],
      },
      {
        id: "2027-04-01",
        title: "SS 2027",
        entries: [
          {
            id: "hoffmann",
            weekday: "Sem.",
            day: "40.",
            title: "Peter Hoffmann",
            href: "#hoffmann",
            lines: [],
          },
        ],
      },
    ],
    notices: [],
  },
  {
    kind: "photos",
    id: "photos",
    album: {
      id: "weihnachtskneipe",
      title: "Weihnachtskneipe",
      href: "#weihnachtskneipe",
      cover: {
        kind: "pictures",
        urls: [
          picture("d6c3a0", "6f8f4f"),
          picture("a0c4d6", "4f6f8f"),
          picture("d6a0b7", "8f4f6f"),
        ],
      },
      badge: { label: "24 Fotos", glyph: glyphs.images },
      details: ["19. Dezember 2026"],
    },
    showAll: {
      label: "Alle anzeigen",
      accessibleLabel: "Alle anzeigen: Neue Fotos",
      href: "#fotos",
    },
  },
];

const meta = preview.meta({
  title: "Pages/HomeOverview",
  component: HomeOverviewPage,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    greeting: "Guten Abend, Anni",
    semesterName: "WS 2026/27",
    cards: CARDS,
    panel: { kind: "closed" },
    controls: (
      <AtomToggleGroup
        label="Ansicht"
        options={[
          {
            id: "overview",
            label: "Überblick",
            glyph: glyphs.home,
            showLabel: true,
          },
          {
            id: "timeline",
            label: "Zeitstrahl",
            glyph: glyphs.clock,
            showLabel: true,
          },
        ]}
        selectedId="overview"
        onChange={fn()}
      />
    ),
  },
});

/** Every card, with more events and tasks than a card shows. */
export const AllCards = meta.story({
  play: async ({ canvas }) => {
    for (const title of [
      "Nächste Termine",
      "Zu erledigen",
      "Geburtstage",
      "Semesterjubiläen",
      "Neue Fotos",
    ]) {
      await expect(
        canvas.getAllByRole("heading", { level: 2, name: title }).length,
      ).toBeGreaterThan(0);
    }
    const [jubilees] = canvas.getAllByRole("heading", { name: "SS 2027" });
    await expect(jubilees).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "Alle anzeigen: Zu erledigen" })
        .length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.queryAllByRole("link", { name: "Foto im Profil hochladen" }),
    ).toEqual([]);
  },
});

/**
 * An own Chargiertermin among the events, behind them, and a cancelled
 * one; they take the places of later events (PRD 016).
 */
export const OwnChargiertermine = meta.story({
  args: {
    cards: CARDS.map((card) =>
      card.kind === "events"
        ? {
            ...card,
            entries: [
              ...card.entries.slice(0, 1),
              {
                ...event(
                  "stiftungsfest",
                  "Sa.",
                  "09.01.",
                  "125. Stiftungsfest · KStV Rheno-Palatia Köln",
                  "19:00 · Festsaal am Rheinufer",
                ),
                badges: [
                  { label: "du chargierst mit", tone: "primary" as const },
                ],
                isQuiet: true,
              },
              ...card.entries.slice(1, 2),
              {
                ...event(
                  "vv",
                  "Sa.",
                  "23.01.",
                  "KV-VV",
                  "ganztägig · Würzburg",
                ),
                badges: [{ label: "Abgesagt", tone: "danger" as const }],
                isStruck: true,
                isQuiet: true,
              },
              ...card.entries.slice(2),
            ],
          }
        : card,
    ),
  },
  play: async ({ canvas }) => {
    const [card] = canvas.getAllByRole("list", { name: "Nächste Termine" });
    const entries = within(card).getAllByRole("listitem");
    await expect(
      entries.map((entry) => within(entry).getByRole("link").textContent),
    ).toEqual([
      "Stammtisch",
      "125. Stiftungsfest · KStV Rheno-Palatia Köln",
      "Semesterantrittskneipe",
      "KV-VV",
    ]);
    await expect(within(card).getByText("du chargierst mit")).toBeVisible();
    await expect(within(card).getByText("Abgesagt")).toBeVisible();
  },
});

/** The own Chargiertermine that failed to load leave the events in place. */
export const OwnChargiertermineFailed = meta.story({
  args: {
    cards: CARDS.map((card) =>
      card.kind === "events"
        ? {
            ...card,
            notices: [
              "Deine Chargiertermine konnten nicht geladen werden. Bitte versuche es später erneut.",
            ],
          }
        : card,
    ),
  },
  play: async ({ canvas }) => {
    const [notice] = canvas.getAllByRole("alert");
    await expect(notice).toHaveTextContent(
      "Deine Chargiertermine konnten nicht geladen werden.",
    );
    const [entry] = canvas.getAllByRole("link", { name: "Stammtisch" });
    await expect(entry).toBeVisible();
  },
});

/** The Semesterjubiläen that failed to load say so in their card. */
export const JubileesFailed = meta.story({
  args: {
    cards: CARDS.map((card) =>
      card.kind === "jubilees"
        ? {
            ...card,
            sections: [],
            notices: [
              "Die Semesterjubiläen konnten nicht geladen werden. Bitte versuche es später erneut.",
            ],
          }
        : card,
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("alert").length).toBeGreaterThan(0);
  },
});
