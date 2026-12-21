import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { AtomTable, type TableSort } from "./atom-table.tsx";

const columns = [
  { id: "name", label: "Name", isSortable: true },
  { id: "ort", label: "Ort" },
  { id: "datum", label: "Eingetreten", align: "end", isSortable: true },
] as const;

const rows = [
  { id: "1", cells: ["Anna Becker", "Heidelberg", "01.10.2021"] },
  { id: "2", cells: ["Jonas Weber", "Freiburg", "15.04.2022"] },
  { id: "3", cells: ["Lea Hoffmann", "Tübingen", "03.11.2023"] },
];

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

export const AlignedToTheStart: Story = {
  args: {
    columns: [
      { id: "name", label: "Name", align: "start" },
      { id: "ort", label: "Ort", align: "start" },
      { id: "datum", label: "Eingetreten", align: "start" },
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
