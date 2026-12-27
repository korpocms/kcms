import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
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
    coverUrl: picture("87a9c9", "5d8a5b"),
    details: ["Sa., 12. Dezember 2026", "48 Fotos"],
  },
  {
    id: "2",
    title: "Stiftungsfest mit Festkommers und Ball im großen Saal",
    href: "#stiftungsfest",
    coverUrl: picture("c98787", "8a6a5b"),
    details: ["Fr., 20. November 2026", "132 Fotos"],
  },
  {
    id: "3",
    title: "Antrittskneipe",
    href: "#antrittskneipe",
    coverUrl: picture("b7a0d6", "4f6f8f"),
    details: ["Sa., 24. Oktober 2026", "1 Foto"],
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

export const Default: Story = {
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", {
      name: "Weihnachtskneipe",
    })) {
      await expect(link).toHaveAttribute("href", "#weihnachtskneipe");
    }
    await expect(canvas.getAllByText("132 Fotos")).toHaveLength(2);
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
