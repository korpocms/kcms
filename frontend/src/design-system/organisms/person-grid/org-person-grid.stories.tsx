import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgPersonGrid } from "./org-person-grid.tsx";

const meta = {
  title: "Organisms/PersonGrid",
  component: OrgPersonGrid,
  args: {
    label: "Personen",
    emptyText: "Niemand gefunden.",
    groups: [
      {
        id: "aktive",
        title: "Aktive",
        people: [
          {
            id: "1",
            name: "Anna Berg",
            nickname: "„Bergziege“",
            href: "#anna",
            detail: "Aktive",
            highlights: [
              {
                id: "charge",
                glyph: glyphs.star,
                glyphLabel: "Charge",
                tone: "primary",
                text: "Senior",
              },
              {
                id: "birthday",
                glyph: glyphs.cake,
                glyphLabel: "Geburtstag",
                tone: "warning",
                text: "Sa., 27.12.",
              },
            ],
          },
          { id: "2", name: "Jonas Klein", href: "#jonas", detail: "Aktive" },
        ],
      },
      {
        id: "alte-herren",
        title: "Alte Herren",
        people: [
          {
            id: "3",
            name: "Heiner Niehaus",
            href: "#heiner",
            detail: "Alter Herr",
          },
          {
            id: "4",
            name: "Hermann Vogel",
            href: "#hermann",
            detail: "Alter Herr",
            badge: { label: "† 12.03.2024", tone: "neutral" },
          },
        ],
      },
    ],
  },
} satisfies Meta<typeof OrgPersonGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Grouped: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Aktive (2)" })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "Heiner Niehaus" })[0],
    ).toHaveAttribute("href", "#heiner");
    await expect(canvas.getAllByText("Sa., 27.12.")[0]).toBeVisible();
  },
};

export const Ungrouped: Story = {
  args: {
    groups: [
      {
        id: "all",
        people: [
          { id: "1", name: "Anna Berg", href: "#anna" },
          { id: "2", name: "Jonas Klein", href: "#jonas" },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("heading")).toHaveLength(0);
    await expect(
      canvas.getAllByRole("link", { name: "Jonas Klein" })[0],
    ).toBeVisible();
  },
};

export const List: Story = {
  args: {
    layout: "list",
    groups: [
      {
        id: "chargen",
        people: [
          { id: "1", name: "Anna Berg", href: "#anna", detail: "Senior" },
          { id: "2", name: "Jonas Klein", href: "#jonas", detail: "Consenior" },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Jonas Klein" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("Consenior")[0]).toBeVisible();
  },
};

export const Empty: Story = {
  args: { groups: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Niemand gefunden.")[0]).toBeVisible();
  },
};

export const Loading: Story = {
  args: { loadingLabel: "Wird geladen …" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Wird geladen …")[0]).toBeInTheDocument();
  },
};
