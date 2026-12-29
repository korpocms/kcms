import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgLifeline } from "./org-lifeline.tsx";
import { OrgFilterMenu } from "../filter-menu/org-filter-menu.tsx";
import { OrgSearchFilter } from "../search-filter/org-search-filter.tsx";

const meta = {
  title: "Organisms/Lifeline",
  component: OrgLifeline,
  args: {
    title: "Werdegang",
    emptyText: "Noch keine Einträge.",
    entries: [
      {
        id: "1",
        date: "15.10.2022",
        title: "Fux",
        source: "Status",
        glyph: glyphs.userPlus,
        tone: "primary",
      },
      {
        id: "2",
        date: "15.10.2022",
        title: "Leibfux von Simon Seidel",
        source: "Bierfamilie",
        glyph: glyphs.link,
        tone: "neutral",
      },
      {
        id: "3",
        date: "SoSe 2025",
        title: "Schriftwart",
        detail: "Amt",
        source: "Ämter",
        glyph: glyphs.briefcase,
        tone: "success",
      },
      {
        id: "4",
        date: "WS 2026/27",
        title: "Consenior",
        detail: "Charge",
        source: "Chargen",
        glyph: glyphs.star,
        tone: "success",
        currentLabel: "aktuell",
      },
    ],
    filter: (
      <OrgFilterMenu
        label="Filter"
        selectAll="Alle auswählen"
        only="nur"
        sections={[
          {
            kind: "multi",
            id: "categories",
            title: "Anzeigen",
            selectedIds: ["status", "chargen"],
            defaultIds: ["status", "chargen"],
            options: [
              { id: "status", label: "Status" },
              { id: "chargen", label: "Chargen" },
            ],
            onChange: fn(),
          },
        ]}
        reset={{ label: "Filter zurücksetzen", onReset: fn() }}
      />
    ),
  },
} satisfies Meta<typeof OrgLifeline>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Steps: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Consenior")[0]).toBeVisible();
    await expect(canvas.getAllByText("aktuell")[0]).toBeVisible();
    await expect(
      canvas.getAllByText("15.10.2022 · Bierfamilie")[0],
    ).toBeVisible();
  },
};

// A search filter measures its own width, so beside the title it must be
// given room instead of sticking out past the section.
export const SearchFilterBesideTitle: Story = {
  args: {
    filter: (
      <OrgSearchFilter
        filter={{
          tagLabels: {
            edit: (title) => `${title} ändern`,
            remove: (title) => `Filter ${title} entfernen`,
          },
          label: "Filter",
          selectAll: "Alle auswählen",
          only: "nur",
          sections: [],
          reset: { label: "Filter zurücksetzen", onReset: fn() },
        }}
      />
    ),
  },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", { name: "Filter" })) {
      const section = button.closest("section");
      await expect(section).not.toBeNull();
      await expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(
        (section?.getBoundingClientRect().right ?? 0) + 1,
      );
    }
  },
};

export const Primary: Story = {
  args: {
    entries: [
      {
        id: "1",
        date: "15.10.2022",
        title: "Fux",
        source: "Status",
        glyph: glyphs.userPlus,
        tone: "primary",
      },
    ],
  },
};

export const Success: Story = {
  args: {
    entries: [
      {
        id: "1",
        date: "SoSe 2025",
        title: "Schriftwart",
        source: "Ämter",
        glyph: glyphs.briefcase,
        tone: "success",
      },
    ],
  },
};

export const Neutral: Story = {
  args: {
    entries: [
      {
        id: "1",
        date: "15.10.2022",
        title: "Leibfux von Simon Seidel",
        source: "Bierfamilie",
        glyph: glyphs.link,
        tone: "neutral",
      },
    ],
  },
};

export const Empty: Story = {
  args: { entries: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Einträge.")[0]).toBeVisible();
  },
};

export const WithToday: Story = {
  args: { now: { label: "Heute · 22. Dezember 2026", position: 2 } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Heute · 22. Dezember 2026")[0],
    ).toBeVisible();
  },
};

export const Plain: Story = {
  args: {
    appearance: "plain",
    filter: undefined,
    entries: [
      {
        id: "event",
        date: "17.12.2026",
        title: "Weihnachtskneipe",
        source: "Veranstaltungen",
        glyph: glyphs.calendar,
        tone: "danger",
        isFilled: true,
      },
      {
        id: "status",
        date: "22.10.2026",
        title: "Noah Zimmermann wird Fux",
        source: "Status",
        glyph: glyphs.shieldCheck,
        tone: "primary",
        isFilled: true,
      },
      {
        id: "birthday",
        date: "14.06.2026",
        title: "Klaus Becker wird 65",
        source: "Geburtstage",
        glyph: glyphs.cake,
        tone: "success",
        isFilled: true,
      },
      {
        id: "leib",
        date: "05.11.2026",
        title: "Felix Neumann wird Leibfux von Moritz Fischer",
        source: "Bierfamilie",
        glyph: glyphs.link,
        tone: "neutral",
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Weihnachtskneipe")[0]).toBeVisible();
    await expect(canvas.queryByText("Werdegang")).toBeNull();
  },
};

export const DateLinks: Story = {
  args: {
    filter: undefined,
    entries: [
      {
        id: "discharged",
        date: "SoSe 2025",
        dateHref: "/app/semesters/sose-2025",
        title: "Fuchsmajor",
        detail: "Charge",
        source: "Chargen",
        glyph: glyphs.star,
        tone: "success",
        noteLabel: "dechargiert",
      },
      {
        id: "current",
        date: "WS 2026/27",
        dateHref: "/app/semesters/ws-2026",
        title: "Consenior",
        detail: "Charge",
        source: "Chargen",
        glyph: glyphs.star,
        tone: "success",
        currentLabel: "aktuell",
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "SoSe 2025" })[0],
    ).toBeVisible();
    await expect(
      canvas.queryAllByRole("link", { name: "Fuchsmajor" }),
    ).toHaveLength(0);
    await expect(canvas.getAllByText("dechargiert")[0]).toBeVisible();
  },
};
