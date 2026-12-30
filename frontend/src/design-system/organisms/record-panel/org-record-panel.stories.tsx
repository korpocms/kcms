import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgDataSection } from "../data-section/org-data-section.tsx";
import { OrgRecordPanel } from "./org-record-panel.tsx";

const onEdit = fn();
const onExpand = fn();

const meta = {
  title: "Organisms/RecordPanel",
  component: OrgRecordPanel,
  args: {
    isOpen: true,
    title: "Weihnachtskneipe",
    recordKey: "weihnachtskneipe",
    closeLabel: "Schließen",
    onClose: fn(),
    primaryAction: { label: "Bearbeiten", onPress: onEdit },
    children: (
      <OrgDataSection
        title="Details"
        rows={[
          { label: "Wann", value: "Sa, 16.01.2027, 20 Uhr c.t." },
          { label: "Ort", value: "Kneipsaal" },
        ]}
      />
    ),
  },
} satisfies Meta<typeof OrgRecordPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Without the frame of the app the panel lies over the page. */
export const OverThePage: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // Each theme opens a panel; the dark one lies on top.
    const dialog = body.getAllByRole("dialog").at(-1);
    await expect(dialog).toBeVisible();
    // The sections of the record nest below the panel's title.
    const inPanel = within(dialog ?? document.body);
    await expect(
      inPanel.getByRole("heading", { level: 2, name: "Weihnachtskneipe" }),
    ).toBeVisible();
    await expect(
      inPanel.getByRole("heading", { level: 3, name: "Details" }),
    ).toBeVisible();
    await userEvent.click(
      within(dialog ?? document.body).getByRole("button", {
        name: "Bearbeiten",
      }),
    );
    await expect(onEdit).toHaveBeenCalled();
  },
};

/** Rare and destroying actions wait behind the menu in the title row. */
export const WithMenu: Story = {
  args: {
    secondaryActions: [{ label: "Absagen", onPress: fn() }],
    menu: {
      label: "Aktionen für Weihnachtskneipe",
      actions: [
        { label: "Duplizieren", onPress: fn() },
        { label: "Löschen", onPress: fn(), isDanger: true },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const menu = body
      .getAllByRole("button", { name: "Aktionen für Weihnachtskneipe" })
      .at(-1);
    await userEvent.click(menu ?? document.body);
    await expect(body.getByRole("menuitem", { name: "Löschen" })).toBeVisible();
  },
};

/** An action that cannot be used stays in the menu with its reason. */
export const WithDisabledAction: Story = {
  args: {
    menu: {
      label: "Aktionen für Weihnachtskneipe",
      actions: [
        {
          label: "Löschen",
          onPress: fn(),
          isDanger: true,
          disabledReason: "Schon abgerechnet, daher nicht löschbar",
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const menu = body
      .getAllByRole("button", { name: "Aktionen für Weihnachtskneipe" })
      .at(-1);
    await userEvent.click(menu ?? document.body);
    const remove = body.getByRole("menuitem", {
      name: "Löschen Schon abgerechnet, daher nicht löschbar",
    });
    await expect(remove).toHaveAttribute("aria-disabled", "true");
  },
};

export const ExpandsToPage: Story = {
  args: {
    expand: { label: "Seite öffnen", onExpand },
    description: "Kneipe mit Gästen",
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const open = body.getAllByRole("button", { name: "Seite öffnen" }).at(-1);
    await userEvent.click(open ?? document.body);
    await expect(onExpand).toHaveBeenCalled();
  },
};

/** The date of an event leads the title. */
export const WithLeadingDate: Story = {
  args: {
    leading: { kind: "date", day: "16", month: "Jan." },
    description: "Sa, 16.01.2027, 20 Uhr c.t.",
  },
};

/** The glyph of a folder leads the title. */
export const WithLeadingGlyph: Story = {
  args: {
    title: "Protokolle",
    leading: { kind: "glyph", glyph: glyphs.folder },
    primaryAction: undefined,
  },
};
