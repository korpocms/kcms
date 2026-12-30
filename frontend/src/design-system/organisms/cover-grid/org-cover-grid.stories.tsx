import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { type CoverGridCard, OrgCoverGrid } from "./org-cover-grid.tsx";

/** Pictures drawn for the stories, each a landscape in its own colours. */
function picture(sky: string, land: string): string {
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%23${sky}'/%3E%3Cpath d='M0 150 Q75 100 150 150 T300 140 V200 H0Z' fill='%23${land}'/%3E%3C/svg%3E`;
}

const CARDS: CoverGridCard[] = [
  {
    id: "1",
    title: "Weihnachtskneipe",
    href: "#weihnachtskneipe",
    cover: {
      kind: "pictures",
      urls: [
        picture("87a9c9", "5d8a5b"),
        picture("d6c3a0", "8f6f4f"),
        picture("a0c9d6", "4f8f7f"),
      ],
    },
    badge: { label: "48 Fotos", glyph: glyphs.images },
    details: ["Sa., 12. Dezember 2026"],
  },
  {
    id: "2",
    title: "Stiftungsfest mit Festkommers und Ball im großen Saal",
    href: "#stiftungsfest",
    cover: {
      kind: "pictures",
      urls: [picture("c98787", "8a6a5b"), picture("c9c087", "6a8a5b")],
    },
    badge: { label: "2 Fotos", glyph: glyphs.images },
    details: ["Fr., 20. November 2026"],
  },
  {
    id: "3",
    title: "Antrittskneipe",
    href: "#antrittskneipe",
    cover: { kind: "pictures", urls: [picture("b7a0d6", "4f6f8f")] },
    badge: { label: "1 Foto", glyph: glyphs.images },
    details: ["Sa., 24. Oktober 2026"],
  },
];

const meta = {
  title: "Organisms/CoverGrid",
  component: OrgCoverGrid,
  args: {
    label: "Alben",
    groups: [{ id: "all", cards: CARDS }],
  },
} satisfies Meta<typeof OrgCoverGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Covers of three, two, and one picture, each with its count on it. */
export const Default: Story = {
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", {
      name: "Weihnachtskneipe",
    })) {
      await expect(link).toHaveAttribute("href", "#weihnachtskneipe");
    }
    await expect(canvas.getAllByText("48 Fotos")).toHaveLength(2);
  },
};

export const Loading: Story = {
  args: { loadingLabel: "Alben werden geladen" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Alben werden geladen")).toHaveLength(2);
  },
};

/** Grouped, such as the albums by semester, each heading with its count. */
export const Grouped: Story = {
  args: {
    groups: [
      { id: "ws26", title: "WS 2026/27", cards: CARDS.slice(0, 2) },
      { id: "ss26", title: "SS 2026", cards: CARDS.slice(2) },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "WS 2026/27 (2)" }),
    ).toHaveLength(2);
  },
};

/**
 * An add card for an event without photos, counted apart from the albums,
 * and a group without cards that says so.
 */
export const WithAddCard: Story = {
  args: {
    groups: [
      {
        id: "ws26",
        title: "WS 2026/27",
        cards: [
          {
            id: "4",
            title: "Stammtisch",
            addLabel: "Fotos hinzufügen",
            onPress: fn(),
            details: ["Do., 7. Januar 2027"],
          },
          ...CARDS.slice(0, 1),
        ],
      },
      {
        id: "ss26",
        title: "SS 2026",
        cards: [],
        emptyText: "Keine Alben in diesem Semester.",
      },
    ],
  },
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "WS 2026/27 (1)" }),
    ).toHaveLength(2);
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Stammtisch: Fotos hinzufügen",
      })[0],
    );
    const add = args.groups[0].cards[0];
    await expect("onPress" in add && add.onPress).toHaveBeenCalledOnce();
    await expect(
      canvas.getAllByText("Keine Alben in diesem Semester."),
    ).toHaveLength(2);
  },
};

/** Found by a search: the matched parts of each title are emphasised. */
export const Searched: Story = {
  args: {
    groups: [
      {
        id: "all",
        cards: [
          { ...(CARDS[0] as CoverGridCard), highlights: [[10, 16]] },
          { ...(CARDS[2] as CoverGridCard), highlights: [[8, 14]] },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Antrittskneipe" }),
    ).toHaveLength(2);
  },
};

/**
 * Organizations without pictures, each with its colour band: one of three
 * stripes, one whose middle colour is not known, and one without colours,
 * whose cover shows a glyph instead.
 */
export const Bands: Story = {
  args: {
    groups: [
      {
        id: "bonn",
        title: "Bonn",
        cards: [
          {
            id: "5",
            title: "Corps Rhenania",
            href: "#rhenania",
            cover: {
              kind: "band",
              segments: [
                { units: 9, colour: "#1f4e8c" },
                { units: 9, colour: "#ffffff" },
                { units: 9, colour: "#c8102e" },
              ],
              label: "blau-weiß-rot",
            },
            details: ["Corps"],
          },
          {
            id: "6",
            title: "Burschenschaft Alemannia",
            href: "#alemannia",
            cover: {
              kind: "band",
              segments: [
                { units: 9, colour: "#000000" },
                { units: 9, colour: null },
                { units: 9, colour: "#d4af37" },
              ],
              label: "schwarz-unbekannt-gold",
            },
            details: ["Burschenschaft"],
          },
          {
            id: "7",
            title: "Ortszirkel Bonn",
            href: "#ortszirkel",
            cover: { kind: "band", segments: [], label: "Keine Farben" },
            details: ["Ortszirkel"],
          },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("img", { name: "blau-weiß-rot" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("img", { name: "Keine Farben" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("heading", { name: "Bonn (3)" }),
    ).toHaveLength(2);
  },
};
