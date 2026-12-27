import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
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
    await expect(body.getByRole("dialog")).toBeVisible();
    await userEvent.click(body.getByRole("button", { name: "Bearbeiten" }));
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
    await userEvent.click(
      body.getByRole("button", { name: "Aktionen für Weihnachtskneipe" }),
    );
    await expect(body.getByRole("menuitem", { name: "Löschen" })).toBeVisible();
  },
};

export const ExpandsToPage: Story = {
  args: {
    expand: { label: "Seite öffnen", onExpand },
    description: "Kneipe mit Gästen",
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(body.getByRole("button", { name: "Seite öffnen" }));
    await expect(onExpand).toHaveBeenCalled();
  },
};
