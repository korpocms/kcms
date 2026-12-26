import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect, fn } from "storybook/test";
import { AtomMenu } from "../../atoms/menu/atom-menu.tsx";
import { MolPagination } from "../../molecules/pagination/mol-pagination.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import dataTable from "../../organisms/data-table/org-data-table.stories.tsx";
import { OrgDataTable } from "../../organisms/data-table/org-data-table.tsx";
import type { DataTableState } from "../../organisms/data-table/state/data-table-state.ts";
import { OrgListToolbar } from "../../organisms/list-toolbar/org-list-toolbar.tsx";
import { OrgPageHeader } from "../../organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "./template-collection.tsx";

// The members of the DataTable stories, with their status badges, row
// actions, and empty state.
function table(state: DataTableState): ReactElement {
  return <OrgDataTable {...dataTable.args} state={state} />;
}

const meta = {
  title: "Templates/Collection",
  component: TemplateCollection,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    header: (
      <OrgPageHeader
        title="Mitglieder"
        description="Alle Mitglieder der Verbindung mit ihrem Status."
        primaryAction={{ label: "Mitglied anlegen", onPress: fn() }}
      />
    ),
    toolbar: (
      <>
        <MolTextField label="Suchen" value="" onChange={fn()} />
        <AtomMenu
          label="Status"
          appearance="button"
          groups={[
            [
              { id: "alle", label: "Alle", onAction: fn() },
              { id: "aktiv", label: "Aktiv", onAction: fn() },
              { id: "ausstehend", label: "Ausstehend", onAction: fn() },
              { id: "ausgetreten", label: "Ausgetreten", onAction: fn() },
            ],
          ]}
        />
      </>
    ),
    content: table("loaded"),
    footer: (
      <MolPagination
        label="Seiten der Mitglieder"
        summary="Seite 1 von 3"
        page={1}
        pageCount={3}
        previousLabel="Zurück"
        nextLabel="Weiter"
        onPageChange={fn()}
      />
    ),
  },
} satisfies Meta<typeof TemplateCollection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Loaded: Story = {
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Mitglieder",
    })) {
      await expect(heading).toBeVisible();
    }
    for (const field of canvas.getAllByRole("textbox", { name: "Suchen" })) {
      await expect(field).toBeVisible();
    }
    for (const cell of canvas.getAllByRole("rowheader", {
      name: "Anna Becker",
    })) {
      await expect(cell).toBeVisible();
    }
  },
};

export const Loading: Story = {
  args: { content: table("loading") },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("rowheader", { name: "Anna Becker" }),
    ).toHaveLength(0);
  },
};

export const Empty: Story = {
  args: { content: table("empty"), footer: undefined },
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Noch keine Mitglieder",
    })) {
      await expect(heading).toBeVisible();
    }
  },
};

export const StickyToolbar: Story = {
  args: { isToolbarSticky: true },
  play: async ({ canvas }) => {
    const [search] = canvas.getAllByRole("textbox", { name: "Suchen" });
    await expect(search).toBeVisible();
  },
};

/** A list toolbar in place of the toolbar, which sticks on its own. */
export const WithListToolbar: Story = {
  args: {
    toolbar: undefined,
    listToolbar: (
      <OrgListToolbar
        search={{
          label: "Mitglieder suchen",
          shortcutLabels: { apple: "⌘F", other: "Strg+F" },
          placeholder: "Mitglieder suchen, z. B. Weber status:Fux",
          query: "",
          onQueryChange: fn(),
        }}
      />
    ),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("searchbox", { name: "Mitglieder suchen" }),
    ).not.toHaveLength(0);
  },
};
