import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { AtomBadge } from "../badge/atom-badge.tsx";
import { AtomMenu } from "../menu/atom-menu.tsx";
import { AtomTable, type TableSort } from "./atom-table.tsx";

const columns = [
  { id: "name", label: "Name", isSortable: true },
  { id: "ort", label: "Ort" },
  { id: "status", label: "Status" },
  { id: "datum", label: "Eingetreten", align: "end", isSortable: true },
  { id: "aktionen", label: "Aktionen", align: "end" },
] as const;

const rows = [
  ["1", "Anna Becker", "Heidelberg", "Aktiv", "01.10.2021"],
  ["2", "Jonas Weber", "Freiburg", "Ausstehend", "15.04.2022"],
  ["3", "Lea Hoffmann", "Tübingen", "Aktiv", "03.11.2023"],
].map(([id = "", name = "", place, status = "", date]) => ({
  id,
  cells: [
    name,
    place,
    <AtomBadge
      key="status"
      label={status}
      tone={status === "Aktiv" ? "success" : "warning"}
    />,
    date,
    <AtomMenu
      key="aktionen"
      label={`Aktionen für ${name}`}
      groups={[[{ id: "bearbeiten", label: "Bearbeiten", onAction: fn() }]]}
    />,
  ],
}));

const meta = {
  title: "Atoms/Table",
  component: AtomTable,
  args: { label: "Mitglieder", columns, rows },
} satisfies Meta<typeof AtomTable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  args: { selection: "none" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("grid", { name: "Mitglieder" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("rowheader", { name: "Anna Becker" }),
    ).toHaveLength(2);
  },
};

/** The name names each row, though the place comes first. */
export const RowHeaderNotFirst: Story = {
  args: {
    columns: [
      { id: "ort", label: "Ort" },
      { id: "name", label: "Name", isRowHeader: true },
      { id: "status", label: "Status" },
      { id: "datum", label: "Eingetreten", align: "end" },
      { id: "aktionen", label: "Aktionen", align: "end" },
    ],
    rows: rows.map((row) => ({
      ...row,
      cells: [row.cells[1], row.cells[0], ...row.cells.slice(2)],
    })),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("rowheader", { name: "Anna Becker" }),
    ).toHaveLength(2);
  },
};

export const AlignedToTheStart: Story = {
  args: {
    columns: [
      { id: "name", label: "Name", align: "start" },
      { id: "ort", label: "Ort", align: "start" },
      { id: "status", label: "Status", align: "start" },
      { id: "datum", label: "Eingetreten", align: "start" },
      { id: "aktionen", label: "Aktionen", align: "start" },
    ],
  },
};

export const Sorted: Story = {
  args: { sort: { column: "name", direction: "ascending" } },
  render: function Render(args) {
    const [sort, setSort] = useState<TableSort | undefined>(args.sort);
    return <AtomTable {...args} sort={sort} onSortChange={setSort} />;
  },
  play: async ({ canvas }) => {
    const [name] = canvas.getAllByRole("columnheader", { name: /Name/ });
    await expect(name).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(name);
    await expect(name).toHaveAttribute("aria-sort", "descending");
  },
};

export const SingleSelection: Story = {
  args: { selection: "single", selected: ["2"], onSelectionChange: fn() },
  play: async ({ args, canvas }) => {
    const [row] = canvas.getAllByRole("row", { name: /Lea Hoffmann/ });
    await userEvent.click(row);
    await expect(args.onSelectionChange).toHaveBeenCalledWith(["3"]);
  },
};

export const MultipleSelection: Story = {
  args: { selection: "multiple", selected: ["1", "3"] },
  render: function Render(args) {
    const [selected, setSelected] = useState(args.selected);
    return (
      <AtomTable
        {...args}
        selected={selected}
        onSelectionChange={setSelected}
      />
    );
  },
  play: async ({ canvas }) => {
    const [all] = canvas.getAllByRole("checkbox");
    await userEvent.click(all);
    await expect(all).toBeChecked();
  },
};

export const RowAction: Story = {
  args: { onRowAction: fn() },
  play: async ({ args, canvas }) => {
    const [row] = canvas.getAllByRole("row", { name: /Jonas Weber/ });
    await userEvent.click(row);
    await expect(args.onRowAction).toHaveBeenCalledWith("2");
  },
};

export const Empty: Story = {
  args: { rows: [], empty: "Noch keine Mitglieder." },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Mitglieder.")).toHaveLength(2);
  },
};

export const Expandable: Story = {
  args: {
    rows: rows.map((entry, index) =>
      index === 2
        ? entry
        : { ...entry, detail: `Mitgliedsnummer ${entry.id}, Beitrag bezahlt` },
    ),
    expanded: ["1"],
    detailLabel: "Details",
  },
  render: function Render(args) {
    const [expanded, setExpanded] = useState(args.expanded);
    return (
      <AtomTable {...args} expanded={expanded} onExpandedChange={setExpanded} />
    );
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: /^(Erweitern|Reduzieren)/ }),
    ).toHaveLength(4);
    await expect(
      canvas.getAllByText("Mitgliedsnummer 1, Beitrag bezahlt"),
    ).toHaveLength(2);
    const [toggle] = canvas.getAllByRole("button", {
      name: "Erweitern Jonas Weber",
    });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(
      canvas.getAllByText("Mitgliedsnummer 2, Beitrag bezahlt"),
    ).not.toHaveLength(0);
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(
      canvas.queryAllByText("Mitgliedsnummer 2, Beitrag bezahlt"),
    ).toHaveLength(0);
    const [row] = canvas.getAllByRole("row", { name: /Jonas Weber/ });
    await expect(row).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(row).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  },
};
