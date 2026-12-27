import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { OrgDataSection } from "../data-section/org-data-section.tsx";
import { OrgRecordPanel } from "./org-record-panel.tsx";

const meta = {
  title: "Organisms/RecordPanel",
  component: OrgRecordPanel,
  args: {
    isOpen: true,
    title: "Weihnachtskneipe",
    closeLabel: "Schließen",
    onClose: fn(),
    children: (
      <OrgDataSection
        title="Details"
        rows={[
          { label: "Wann", value: "Sa, 16.01.2027, 20 Uhr c.t." },
          { label: "Ort", value: "Kneipsaal" },
        ]}
      />
    ),
    footer: <AtomButton label="Bearbeiten" appearance="secondary" />,
  },
} satisfies Meta<typeof OrgRecordPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Without the frame of the app the panel lies over the page. */
export const OverThePage: Story = {
  play: async ({ canvasElement }) => {
    const dialog = canvasElement.ownerDocument.querySelector('[role="dialog"]');
    await expect(dialog).not.toBeNull();
  },
};

export const ExpandsToPage: Story = {
  args: {
    expansion: {
      kind: "page",
      expandLabel: "Erweitern",
      onExpand: fn(),
    },
    description: "Kneipe mit Gästen",
  },
  play: async ({ canvasElement, args }) => {
    const body = canvasElement.ownerDocument.body;
    const expand = body.querySelector<HTMLButtonElement>(
      'button[aria-label="Erweitern"]',
    );
    await expect(expand).not.toBeNull();
    expand?.click();
    await expect(
      args.expansion?.kind === "page" ? args.expansion.onExpand : fn(),
    ).toHaveBeenCalled();
  },
};

export const ExpandsInPlace: Story = {
  args: {
    expansion: {
      kind: "in-place",
      expandLabel: "Erweitern",
      shrinkLabel: "Verkleinern",
    },
  },
};
