import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { OrgSortableList, type SortableListRow } from "./org-sortable-list.tsx";

const rowOf = (
  id: string,
  label: string,
  more: Partial<SortableListRow> = {},
): SortableListRow => ({
  id,
  label,
  actionsLabel: `Aktionen für ${label}`,
  isEditable: true,
  ...more,
});

const rows = [
  rowOf("hero", "Aufmacher", { detail: "Eine Verbindung fürs Leben" }),
  rowOf("text", "Text", {
    detail:
      "Das Haus wurde 1901 erbaut und ist seitdem der Mittelpunkt unseres Lebens in der Stadt, mit Garten, Kneipe und Bibliothek.",
    badge: { label: "Fehler", tone: "danger" },
  }),
  rowOf("gallery", "Galerie"),
  rowOf("unknown", "Unbekannter Baustein", { isEditable: false }),
];

const meta = {
  title: "Organisms/SortableList",
  component: OrgSortableList,
  args: {
    label: "Bausteine",
    emptyText: "Noch keine Bausteine.",
    rows,
    selectedId: null,
    editLabel: "Bearbeiten",
    moveUpLabel: "Nach oben",
    moveDownLabel: "Nach unten",
    removeLabel: "Entfernen",
    onEdit: fn(),
    onMove: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof OrgSortableList>;

export default meta;

type Story = StoryObj<typeof meta>;

const firstList = (canvas: ReturnType<typeof within>) =>
  within(canvas.getAllByRole("grid", { name: "Bausteine" })[0] as HTMLElement);

/** A row opens by a press on it or on its button; its menu does the rest. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement }) => {
    const list = firstList(canvas);
    await userEvent.click(list.getByText("Galerie"));
    await expect(args.onEdit).toHaveBeenLastCalledWith("gallery");
    const [edit] = list.getAllByRole("button", { name: /^Bearbeiten/ });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onEdit).toHaveBeenLastCalledWith("hero");
    await expect(args.onEdit).toHaveBeenCalledTimes(2);

    const choose = async (menu: string, action: string) => {
      await userEvent.click(list.getByRole("button", { name: menu }));
      await userEvent.click(
        await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
          name: action,
        }),
      );
    };
    await choose("Aktionen für Text", "Nach oben");
    await expect(args.onMove).toHaveBeenLastCalledWith("text", 0);
    await choose("Aktionen für Galerie", "Entfernen");
    await expect(args.onRemove).toHaveBeenLastCalledWith("gallery");
    await expect(args.onEdit).toHaveBeenCalledTimes(2);
    (document.activeElement as HTMLElement).blur();
  },
};

/** The row that is open in a panel. */
export const Selected: Story = { args: { selectedId: "text" } };

export const Empty: Story = { args: { rows: [] } };

/** The handle moves a row from the keyboard, and the row keeps the focus. */
export const MovedByKeyboard: Story = {
  render: function Render(args) {
    const [current, setCurrent] = useState(args.rows);
    return (
      <OrgSortableList
        {...args}
        rows={current}
        onMove={(id, toIndex) => {
          args.onMove(id, toIndex);
          const others = current.filter((row) => row.id !== id);
          const moved = current.filter((row) => row.id === id);
          setCurrent([
            ...others.slice(0, toIndex),
            ...moved,
            ...others.slice(toIndex),
          ]);
        }}
      />
    );
  },
  play: async ({ args, canvas }) => {
    const list = firstList(canvas);
    const labels = () =>
      list
        .getAllByRole("row")
        .map(
          (row) =>
            rows.find((entry) => row.textContent.includes(entry.label))?.id,
        );
    const drag = async (id: string, keys: string) => {
      const row = list.getAllByRole("row")[labels().indexOf(id)];
      row?.focus();
      await userEvent.keyboard(`{ArrowRight}{Enter}${keys}{Enter}`);
      // React Aria ends a drag 50 ms after the drop, with the focus on the
      // row; a person never starts the next one sooner.
      await new Promise((resolve) => setTimeout(resolve, 150));
      await waitFor(() =>
        expect(list.getAllByRole("row")[labels().indexOf(id)]).toHaveFocus(),
      );
    };
    await drag("hero", "{End}");
    await expect(args.onMove).toHaveBeenLastCalledWith("hero", 3);
    await expect(labels()).toEqual(["text", "gallery", "unknown", "hero"]);
    await drag("unknown", "{Home}");
    await expect(args.onMove).toHaveBeenLastCalledWith("unknown", 0);
    await expect(labels()).toEqual(["unknown", "text", "gallery", "hero"]);
    await drag("text", "{Home}{ArrowDown}{ArrowDown}{ArrowDown}");
    await expect(labels()).toEqual(["unknown", "gallery", "text", "hero"]);
  },
};
