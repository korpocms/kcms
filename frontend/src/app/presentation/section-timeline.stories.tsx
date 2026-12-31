import { expect, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { glyphs } from "../../design-system/icons/glyphs.ts";
import type { LifelineEntry } from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import { SectionTimeline } from "./section-timeline";

const event = (id: string, date: string, title: string): LifelineEntry => ({
  id,
  date,
  title,
  source: "Veranstaltungen",
  detail: "Haus",
  glyph: glyphs.calendar,
  tone: "danger",
  isFilled: true,
});

const own = (
  id: string,
  date: string,
  title: string,
  noteLabel: string,
): LifelineEntry => ({
  id,
  date,
  title,
  source: "Chargiertermine",
  glyph: glyphs.calendar,
  tone: "neutral",
  noteLabel,
  noteTone: "primary",
});

const EVENTS = [
  event("vortrag", "19. Mai 2027", "Vortrag: Geschichte der Verbindung"),
  event("stammtisch", "13. Mai 2027", "Stammtisch"),
  event("maikneipe", "8. Mai 2027", "Maikneipe"),
];

const meta = preview.meta({
  title: "Pages/HomeTimeline",
  component: SectionTimeline,
  args: {
    entries: EVENTS,
    notices: [],
    now: { label: "Heute · 12. Mai 2027", position: 2 },
  },
});

/** The own Chargiertermine, coming and past, among the events (PRD 016). */
export const OwnChargiertermine = meta.story({
  args: {
    entries: [
      own("vv", "22. Mai 2027", "KV-VV", "du chargierst mit"),
      ...EVENTS,
      {
        ...own(
          "sommerkneipe",
          "4. Mai 2027",
          "Sommerkneipe · AV Frisia-Hercynia Hannover",
          "Abgesagt",
        ),
        noteTone: "danger",
        isStruck: true,
      },
      own(
        "maikommers",
        "1. Mai 2027",
        "Maikommers · KStV Askania-Burgundia Bonn",
        "du warst dabei",
      ),
    ],
    now: { label: "Heute · 12. Mai 2027", position: 3 },
  },
  play: async ({ canvas }) => {
    const [timeline] = canvas.getAllByRole("list", { name: "Zeitstrahl" });
    const entries = within(timeline).getAllByRole("listitem");
    await expect(entries[0]).toHaveTextContent("KV-VV");
    await expect(entries[0]).toHaveTextContent("Chargiertermine");
    await expect(entries[0]).toHaveTextContent("du chargierst mit");
    await expect(entries[3]).toHaveTextContent("Heute");
    await expect(entries.at(-1)).toHaveTextContent("du warst dabei");
  },
});

/** The own Chargiertermine that failed to load leave the rest in place. */
export const OwnChargiertermineFailed = meta.story({
  args: {
    notices: [
      "Deine Chargiertermine konnten nicht geladen werden. Bitte versuche es später erneut.",
    ],
  },
  play: async ({ canvas }) => {
    const [notice] = canvas.getAllByRole("alert");
    await expect(notice).toHaveTextContent(
      "Deine Chargiertermine konnten nicht geladen werden.",
    );
    const [entry] = canvas.getAllByText("Maikneipe");
    await expect(entry).toBeVisible();
  },
});
