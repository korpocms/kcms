import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";
import { AtomToast } from "../../atoms/toast/atom-toast.tsx";
import { MolCheckboxField } from "../../molecules/checkbox-field/mol-checkbox-field.tsx";
import { OrgEditDialog } from "../../organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgNameList } from "../../organisms/name-list/org-name-list.tsx";
import { TemplateEmbedded } from "./template-embedded.tsx";

const meta = {
  title: "Templates/Embedded",
  component: TemplateEmbedded,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    content: (
      <OrgNameList
        title="Zusätzliche Rechte"
        items={[{ name: "Mitglieder bearbeiten" }]}
        emptyText="Keine Rechte."
        action={{ label: "Bearbeiten", onPress: fn() }}
      />
    ),
    overlay: null,
    toast: <AtomToast state={{ status: "none" }} />,
  },
} satisfies Meta<typeof TemplateEmbedded>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Section: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("list", { name: "Zusätzliche Rechte" }),
    ).toHaveLength(2);
  },
};

export const WithPanel: Story = {
  args: {
    overlay: (
      <OrgEditDialog
        isOpen={true}
        presentation="side-panel"
        title="Rechte: Senior"
        fields={
          <MolCheckboxField
            label="Mitglieder bearbeiten"
            isSelected={true}
            onChange={fn()}
          />
        }
        submitLabel="Speichern"
        cancelLabel="Abbrechen"
        onSubmit={fn()}
        onClose={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const panel of body.getAllByRole("dialog", {
      name: "Rechte: Senior",
    })) {
      await expect(panel).toBeVisible();
    }
  },
};
