import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import { AtomMenu } from "../../atoms/menu/atom-menu.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgEmptyState } from "../empty-state/org-empty-state.tsx";
import { OrgDataTable } from "./org-data-table.tsx";

const columns = [
  { id: "name", label: "Name", isSortable: true },
  { id: "status", label: "Status" },
  { id: "beitrag", label: "Beitrag", align: "end" },
  { id: "aktionen", label: "Aktionen", align: "end" },
] as const;

const rows = [
  [
    "1",
    "Anna Becker",
    <AtomBadge key="b" label="Aktiv" tone="success" />,
    "120,00 €",
  ],
  [
    "2",
    "Jonas Weber",
    <AtomBadge key="b" label="Ausstehend" tone="warning" />,
    "60,00 €",
  ],
  [
    "3",
    "Lea Hoffmann",
    <AtomBadge key="b" label="Ausgetreten" tone="neutral" />,
    "0,00 €",
  ],
].map(([id, name, status, amount]) => ({
  id: String(id),
  cells: [
    name,
    status,
    amount,
    <AtomMenu
      key="a"
      label={`Aktionen für ${name}`}
      groups={[
        [{ id: "bearbeiten", label: "Bearbeiten", onAction: fn() }],
        [
          {
            id: "entfernen",
            label: "Entfernen",
            onAction: fn(),
            appearance: "danger",
          },
        ],
      ]}
    />,
  ],
}));

const meta = {
  title: "Organisms/DataTable",
  component: OrgDataTable,
  args: {
    label: "Mitglieder",
    loadingLabel: "Wird geladen",
    columns,
    rows,
    sort: { column: "name", direction: "ascending" },
    empty: (
      <OrgEmptyState
        glyph={glyphs.plus}
        title="Noch keine Mitglieder"
        message="Lege das erste Mitglied an, um die Liste zu beginnen."
        action={{ label: "Mitglied anlegen", onPress: fn() }}
      />
    ),
  },
} satisfies Meta<typeof OrgDataTable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Loaded: Story = {
  args: { state: "loaded", selection: "none" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("rowheader", { name: "Anna Becker" }),
    ).toHaveLength(2);
  },
};

export const Loading: Story = {
  args: { state: "loading" },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("rowheader", { name: "Anna Becker" }),
    ).toHaveLength(0);
    for (const table of canvas.getAllByRole("grid", { name: "Mitglieder" })) {
      await expect(table.parentElement?.parentElement).toHaveAttribute(
        "aria-busy",
        "true",
      );
    }
  },
};

export const Empty: Story = {
  args: { state: "empty" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Mitglied anlegen" }),
    ).toHaveLength(2);
  },
};

export const SingleSelection: Story = {
  args: { state: "loaded", selection: "single", selected: ["2"] },
};

export const MultipleSelection: Story = {
  args: { state: "loaded", selection: "multiple", selected: ["1", "3"] },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("checkbox", { checked: true }),
    ).toHaveLength(4);
  },
};
