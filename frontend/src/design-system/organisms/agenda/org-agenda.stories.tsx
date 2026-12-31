import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { phone } from "./org-agenda.stories.css.ts";
import { OrgAgenda } from "./org-agenda.tsx";

const meta = {
  title: "Organisms/Agenda",
  component: OrgAgenda,
  args: {
    label: "Dezember 2026",
    emptyText: "Keine Veranstaltungen.",
    entries: [
      {
        id: "a",
        weekday: "Di",
        day: "08",
        title: "Stammtisch",
        href: "#stammtisch",
        lines: ["20 Uhr s.t. · Zum Löwen"],
        badges: [{ label: "io", tone: "neutral" }],
        isMuted: true,
      },
      {
        id: "b",
        weekday: "Fr",
        day: "25",
        title: "Vortrag: Geschichte der Verbindung",
        href: "#vortrag",
        lines: ["19:30 Uhr · Bibliothek", "Zivil"],
        badges: [{ label: "o", tone: "neutral" }],
      },
      {
        id: "c",
        weekday: "So",
        day: "27",
        title: "Convent",
        href: "#convent",
        lines: ["20 Uhr s.t. · Conventsraum"],
        badges: [
          { label: "abgesagt", tone: "danger" },
          { label: "ho", tone: "neutral" },
        ],
        isStruck: true,
      },
    ],
  },
} satisfies Meta<typeof OrgAgenda>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithMarker: Story = {
  args: { marker: { label: "Heute · Di, 22.12.", index: 1 } },
  play: async ({ canvas }) => {
    const [list] = canvas.getAllByRole("list", { name: "Dezember 2026" });
    await expect(list?.children[1]).toHaveTextContent("Heute · Di, 22.12.");
    for (const link of canvas.getAllByRole("link", { name: "Convent" })) {
      await expect(link).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

export const MarkerAtEnd: Story = {
  args: { marker: { label: "Heute · Do, 31.12.", index: 3 } },
};

export const Empty: Story = {
  args: { entries: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Keine Veranstaltungen.")).toHaveLength(2);
  },
};

export const Plain: Story = {
  args: { appearance: "plain" },
};

/** The entry open beside the agenda fills its date block. */
export const Selected: Story = {
  args: {
    entries: meta.args.entries.map((entry) => ({
      ...entry,
      isSelected: entry.id === "b",
    })),
  },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelectorAll('[aria-current="true"]'),
    ).toHaveLength(2);
  },
};

/** Dates with their month widen every leaf alike, so the titles line up. */
export const FullDates: Story = {
  args: {
    entries: meta.args.entries.map((entry, index) => ({
      ...entry,
      day: ["01.01.", "25.05.", "11.11."][index] ?? entry.day,
    })),
  },
  play: async ({ canvas }) => {
    const leaves = ["01.01.", "25.05.", "11.11."].map((day) => {
      const [text] = canvas.getAllByText(day);
      const leaf = text?.parentElement;
      return {
        text: text?.getBoundingClientRect().width ?? 0,
        leaf: leaf?.getBoundingClientRect().width ?? 0,
      };
    });
    for (const { text, leaf } of leaves) {
      await expect(text).toBeLessThan(leaf);
      await expect(leaf).toBeCloseTo(leaves[0]?.leaf ?? 0, 0);
    }
  },
};

/**
 * Quiet entries, such as dates elsewhere, mute their title beside the
 * others. A past one also steps back with its leaf.
 */
export const Quiet: Story = {
  args: {
    marker: { label: "Heute · Di, 22.12.", index: 2 },
    entries: [
      {
        id: "kommers",
        weekday: "Sa",
        day: "05",
        title: "Kommers · KStV Askania-Burgundia Bonn",
        href: "#kommers",
        lines: ["20 Uhr c.t. · Askanenhaus"],
        badges: [{ label: "du warst dabei", tone: "primary" }],
        isQuiet: true,
        isMuted: true,
      },
      {
        id: "stammtisch",
        weekday: "Di",
        day: "08",
        title: "Stammtisch",
        href: "#stammtisch",
        lines: ["20 Uhr s.t. · Zum Löwen"],
        badges: [{ label: "io", tone: "neutral" }],
        isMuted: true,
      },
      {
        id: "vortrag",
        weekday: "Fr",
        day: "25",
        title: "Vortrag: Geschichte der Verbindung",
        href: "#vortrag",
        lines: ["19:30 Uhr · Bibliothek"],
        badges: [{ label: "o", tone: "neutral" }],
      },
      {
        id: "stiftungsfest",
        weekday: "Sa",
        day: "26",
        title: "125. Stiftungsfest · KStV Rheno-Palatia Köln",
        href: "#stiftungsfest",
        lines: ["19 Uhr s.t. · Festsaal am Rheinufer"],
        badges: [{ label: "2 Chargierte", tone: "neutral" }],
        isQuiet: true,
      },
      {
        id: "kv-vv",
        weekday: "So",
        day: "27",
        title: "KV-VV",
        href: "#kv-vv",
        lines: ["ganztägig · Würzburg"],
        badges: [{ label: "du chargierst mit", tone: "primary" }],
        isQuiet: true,
        isSelected: true,
      },
      {
        id: "kneipe",
        weekday: "Di",
        day: "29",
        title: "Kneipe · AV Frisia-Hercynia Hannover",
        href: "#kneipe",
        lines: ["20 Uhr c.t."],
        badges: [{ label: "abgesagt", tone: "neutral" }],
        isQuiet: true,
        isStruck: true,
      },
    ],
  },
  play: async ({ canvas }) => {
    const colorOf = (name: string) => {
      const [link] = canvas.getAllByRole("link", { name });
      return link === undefined ? "" : getComputedStyle(link).color;
    };
    const quiet = colorOf("125. Stiftungsfest · KStV Rheno-Palatia Köln");
    await expect(quiet).not.toBe(colorOf("Stammtisch"));
    await expect(colorOf("Vortrag: Geschichte der Verbindung")).toBe(
      colorOf("Stammtisch"),
    );
    for (const link of canvas.getAllByRole("link", {
      name: "Kneipe · AV Frisia-Hercynia Hannover",
    })) {
      await expect(link).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

/** In a narrow agenda, such as on a phone, badges stand below the text. */
export const Narrow: Story = {
  args: {
    entries: [
      {
        id: "kommers",
        weekday: "Sa",
        day: "01",
        title: "Maikommers · KStV Askania-Burgundia Bonn",
        href: "#kommers",
        lines: ["20 Uhr c.t. · Askanenhaus", "Vollwichs"],
        badges: [
          { label: "du warst dabei", tone: "primary" },
          { label: "3 Chargierte", tone: "neutral" },
        ],
        isQuiet: true,
        isMuted: true,
      },
      {
        id: "prozession",
        weekday: "Do",
        day: "27",
        title: "Fronleichnamsprozession",
        href: "#prozession",
        lines: ["ganztägig", "Vollwichs"],
        badges: [{ label: "noch niemand", tone: "neutral" }],
        isQuiet: true,
      },
      ...meta.args.entries.slice(2),
    ],
  },
  render: (args) => (
    <div className={phone}>
      <OrgAgenda {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const [line] = canvas.getAllByText("Askanenhaus", { exact: false });
    const [own] = canvas.getAllByText("du warst dabei");
    const [count] = canvas.getAllByText("3 Chargierte");
    const top = own.getBoundingClientRect().top;
    await expect(top).toBeGreaterThan(line.getBoundingClientRect().bottom);
    await expect(count.getBoundingClientRect().top).toBeCloseTo(top, 0);
  },
};
