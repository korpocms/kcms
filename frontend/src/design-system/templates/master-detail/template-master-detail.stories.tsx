import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolQueryField } from "../../molecules/query-field/mol-query-field.tsx";
import { OrgDataSection } from "../../organisms/data-section/org-data-section.tsx";
import { OrgItemList } from "../../organisms/item-list/org-item-list.tsx";
import { OrgPageHeader } from "../../organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "./template-master-detail.tsx";
import { OrgFilterMenu } from "../../organisms/filter-menu/org-filter-menu.tsx";

const meta = {
  title: "Templates/MasterDetail",
  component: TemplateMasterDetail,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    navigation: (
      <OrgPageHeader
        title="Mitglieder"
        description="Die Mitglieder der Verbindung und ihre Daten."
      />
    ),
    master: (
      <OrgItemList
        label="Mitglieder"
        emptyText="Noch keine Mitglieder."
        items={[
          { id: "m-1", label: "Max Muster", detail: "Bursch" },
          { id: "m-2", label: "Erika Beispiel", detail: "Fux" },
          { id: "m-3", label: "Hans Probe", detail: "Alter Herr" },
        ]}
        selectedId="m-1"
        onSelect={fn()}
      />
    ),
    detail: (
      <>
        <AtomText text="Max Muster" font="title" element="h2" />
        <OrgDataSection
          title="Stammdaten"
          rows={[
            { label: "Vorname", value: "Max" },
            { label: "Nachname", value: "Muster" },
          ]}
          action={{ label: "Bearbeiten", onPress: fn() }}
        />
      </>
    ),
  },
} satisfies Meta<typeof TemplateMasterDetail>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithContent: Story = {
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Mitglieder",
    })) {
      await expect(heading).toBeVisible();
    }
  },
};

export const WithMasterToolbar: Story = {
  args: {
    masterToolbar: (
      <MolQueryField
        label="Mitglieder durchsuchen"
        placeholder="z. B. Weber status:Fux"
        query=""
        onQueryChange={fn()}
        marks={[]}
      />
    ),
    masterFilter: (
      <OrgFilterMenu
        label="Filter"
        selectAll="Alle auswählen"
        only="nur"
        sections={[
          {
            kind: "multi",
            id: "status",
            title: "Status",
            selectedIds: ["fux", "bursch"],
            defaultIds: ["fux", "bursch"],
            options: [
              { id: "fux", label: "Fux" },
              { id: "bursch", label: "Bursch" },
            ],
            onChange: fn(),
          },
        ]}
        reset={{ label: "Filter zurücksetzen", onReset: fn() }}
      />
    ),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("searchbox", { name: "Mitglieder durchsuchen" }),
    ).not.toHaveLength(0);
    // The filter shares the toolbar's row with the search.
    const filters = canvas.getAllByRole("button", { name: /Filter/ });
    await expect(filters.length).toBeGreaterThan(0);
  },
};

/** On narrow screens the chosen record replaces the list, with a button back. */
export const WithNarrowPanel: Story = {
  args: {
    masterToolbar: <AtomText text="Suche und Filter" font="label" />,
    narrowPanel: {
      isOpen: true,
      title: "Max Muster",
      closeLabel: "Zurück zu den Mitgliedern",
      onClose: fn(),
    },
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    for (const section of page.getAllByText("Stammdaten")) {
      await expect(section).toBeVisible();
    }
  },
};
