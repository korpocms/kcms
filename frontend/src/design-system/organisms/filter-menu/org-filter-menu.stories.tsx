import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactElement, useState } from "react";
import { expect, fn, screen, userEvent } from "storybook/test";
import { OrgFilterMenu } from "./org-filter-menu.tsx";

const SCOPES = [
  { id: "members", label: "Mitglieder (35)" },
  { id: "left", label: "Ausgetreten (1)" },
  { id: "died", label: "Verstorben (1)" },
];

const STATUSES = [
  { id: "bursch", label: "Bursch (8)" },
  { id: "fux", label: "Fux (8)" },
  { id: "ah", label: "Alter Herr (11)" },
  { id: "inactive", label: "Inaktiver Bursch (3)" },
  { id: "guest", label: "Verkehrsgast (2)" },
];

const ALL_STATUSES = STATUSES.map((status) => status.id);

const meta = {
  title: "Organisms/FilterMenu",
  component: OrgFilterMenu,
  args: {
    label: "Filter",
    selectAll: "Alle auswählen",
    only: "nur",
    sections: [
      {
        kind: "multi",
        id: "status",
        title: "Status",
        selectedIds: ALL_STATUSES,
        defaultIds: ALL_STATUSES,
        options: STATUSES,
        onChange: fn(),
      },
      {
        kind: "sort",
        id: "sort",
        title: "Sortieren",
        selectedId: "name",
        options: [
          { id: "name", label: "Name", direction: "asc", onSelect: fn() },
          { id: "status", label: "Status", direction: "asc", onSelect: fn() },
        ],
        direction: "asc",
        onDirection: fn(),
      },
    ],
    values: {
      all: "Alle",
      selected: (count) => `${count} ausgewählt`,
      directions: { asc: "Aufsteigend", desc: "Absteigend" },
    },
    reset: { label: "Filter zurücksetzen", onReset: fn() },
  },
} satisfies Meta<typeof OrgFilterMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Every section on its default: the button names no count. The menu
 * lists a row per section; a row opens its section in place, and Escape
 * goes back to the rows.
 */
export const Default: Story = {
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: "Filter" });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await screen.findByRole("button", { name: /^Status/ }),
    );
    await expect(
      await screen.findByRole("checkbox", { name: "Fux (8)" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(
      await screen.findByRole("button", { name: /^Sortieren/ }),
    );
    await expect(screen.getByRole("radio", { name: "Name" })).toBeChecked();
    await expect(
      screen.getByRole("radio", { name: "Aufsteigend" }),
    ).toBeChecked();
  },
};

/** The menu's rows, as it opens: the filters, then the ways of showing. */
export const Rows: Story = {
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: "Filter" });
    await userEvent.click(filter as HTMLElement);
    await expect(
      await screen.findByRole("button", { name: /^Status\s*Alle/ }),
    ).toBeVisible();
  },
};

/** A single section counts as changed off its defaultId. */
export const DefaultNotFirst: Story = {
  args: {
    sections: [
      {
        kind: "single",
        id: "level",
        title: "Mindeststufe",
        selectedId: "warning",
        defaultId: "warning",
        options: [
          { id: "info", label: "Info", onSelect: fn() },
          { id: "warning", label: "Warnung", onSelect: fn() },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: /^Filter/ });
    await expect(filter).toHaveAccessibleName("Filter");
  },
};

function MixedMenu(): ReactElement {
  const [scopes, setScopes] = useState<readonly string[]>(["members"]);
  const [statuses, setStatuses] = useState<readonly string[]>(ALL_STATUSES);
  const [grouping, setGrouping] = useState("status");
  return (
    <OrgFilterMenu
      label="Filter"
      selectAll="Alle auswählen"
      only="nur"
      sections={[
        {
          kind: "multi",
          id: "scope",
          title: "Zeigen",
          selectedIds: scopes,
          defaultIds: ["members"],
          options: SCOPES,
          onChange: setScopes,
        },
        {
          kind: "multi",
          id: "status",
          title: "Status",
          selectedIds: statuses,
          defaultIds: ALL_STATUSES,
          options: STATUSES,
          onChange: setStatuses,
        },
        {
          kind: "single",
          id: "grouping",
          title: "Gruppieren",
          selectedId: grouping,
          options: [
            {
              id: "status",
              label: "Nach Status",
              onSelect: () => setGrouping("status"),
            },
            {
              id: "none",
              label: "Nicht gruppieren",
              onSelect: () => setGrouping("none"),
            },
          ],
        },
      ]}
      reset={{
        label: "Filter zurücksetzen",
        onReset: () => {
          setScopes(["members"]);
          setStatuses(ALL_STATUSES);
          setGrouping("status");
        },
      }}
    />
  );
}

/**
 * Multi and single sections in one menu, as on the people page, with
 * its own state: "nur" narrows a section, the count follows, and the
 * button keeps its width.
 */
export const MixedSections: Story = {
  render: () => <MixedMenu />,
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: "Filter" });
    const width = filter?.getBoundingClientRect().width;
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await screen.findByRole("button", { name: /^Status/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "nur Fux (8)" }),
    );
    await expect(filter).toHaveAccessibleName("Filter (1)");
    await expect(filter?.getBoundingClientRect().width).toBe(width);
    await userEvent.click(
      screen.getByRole("button", { name: "Alle auswählen" }),
    );
    await expect(filter).toHaveAccessibleName("Filter");
    await userEvent.keyboard("{Escape}");
  },
};

/**
 * A dates section: quick ranges and from and to fields; a date filter
 * counts, an order that differs from its default does not.
 */
export const Dates: Story = {
  args: {
    sections: [
      {
        kind: "dates",
        id: "date",
        title: "Hochgeladen",
        value: "nach 2025",
        from: "2026-01-01",
        presets: [
          { id: "today", label: "Heute", isSelected: false, onSelect: fn() },
          {
            id: "this-year",
            label: "Dieses Jahr",
            isSelected: false,
            onSelect: fn(),
          },
        ],
        fromLabel: "Von",
        toLabel: "Bis",
        onRange: fn(),
      },
      {
        kind: "sort",
        id: "sort",
        title: "Sortieren",
        selectedId: "size",
        options: [
          { id: "name", label: "Name", direction: "asc", onSelect: fn() },
          { id: "size", label: "Größe", direction: "desc", onSelect: fn() },
        ],
        direction: "desc",
        onDirection: fn(),
      },
    ],
  },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Filter (1)" });
    await userEvent.click(button as HTMLElement);
    await userEvent.click(
      await screen.findByRole("button", { name: /^Hochgeladen/ }),
    );
    const [today] = await screen.findAllByRole("radio", { name: "Heute" });
    await userEvent.click(today as HTMLElement);
    const section = args.sections[0];
    await expect(
      section?.kind === "dates" ? section.presets[0]?.onSelect : undefined,
    ).toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
  },
};
