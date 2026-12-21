import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";
import { AtomToast } from "../../atoms/toast/atom-toast.tsx";
import { MolCheckboxField } from "../../molecules/checkbox-field/mol-checkbox-field.tsx";
import { OrgEditDialog } from "../../organisms/edit-dialog/org-edit-dialog.tsx";
import { TemplateOverlay } from "./template-overlay.tsx";

const meta = {
  title: "Templates/Overlay",
  component: TemplateOverlay,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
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
    toast: <AtomToast state={{ status: "none" }} />,
  },
} satisfies Meta<typeof TemplateOverlay>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithPanel: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const panel of body.getAllByRole("dialog", {
      name: "Rechte: Senior",
    })) {
      await expect(panel).toBeVisible();
    }
  },
};
