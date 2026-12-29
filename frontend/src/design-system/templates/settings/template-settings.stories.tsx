import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { MolSwitchField } from "../../molecules/switch-field/mol-switch-field.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import { MolNotice } from "../../molecules/notice/mol-notice.tsx";
import { OrgDangerZone } from "../../organisms/danger-zone/org-danger-zone.tsx";
import { TemplateSettings } from "./template-settings.tsx";

const meta = {
  title: "Templates/Settings",
  component: TemplateSettings,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    header: {
      title: "Einstellungen",
      description: "Lege fest, wie die Seite heißt und wer Nachrichten erhält.",
    },
    sections: [
      {
        title: "Allgemein",
        description: "Der Name erscheint im Kopf jeder Seite.",
        fields: (
          <>
            <MolTextField label="Name" value="Corps Beispiel" onChange={fn()} />
            <MolTextField
              label="Kurzname"
              hint="Höchstens zwölf Zeichen."
              value="CB"
              onChange={fn()}
            />
            <AtomButton label="Speichern" appearance="primary" />
          </>
        ),
      },
      {
        title: "Benachrichtigungen",
        description: "Wähle, worüber dich das System per E-Mail informiert.",
        fields: (
          <>
            <MolSwitchField
              label="Neue Mitglieder"
              description="Eine Nachricht, sobald sich jemand registriert."
              isSelected={true}
              onChange={fn()}
            />
            <MolSwitchField
              label="Semesterbeginn"
              description="Eine Erinnerung eine Woche vor jedem Semester."
              isSelected={false}
              onChange={fn()}
            />
          </>
        ),
      },
    ],
  },
} satisfies Meta<typeof TemplateSettings>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithSections: Story = {
  play: async ({ canvas }) => {
    for (const name of ["Allgemein", "Benachrichtigungen"]) {
      for (const heading of canvas.getAllByRole("heading", {
        level: 2,
        name,
      })) {
        await expect(heading).toBeVisible();
      }
    }
    for (const field of canvas.getAllByRole("textbox", { name: "Name" })) {
      await expect(field).toBeVisible();
    }
    for (const toggle of canvas.getAllByRole("switch", {
      name: "Neue Mitglieder",
    })) {
      await expect(toggle).toBeChecked();
    }
  },
};

/** A page that could not be saved and that can be deleted. */
export const WithNoticeAndDangerZone: Story = {
  args: {
    isHeaderSticky: true,
    notice: <MolNotice tone="danger" text="Das Speichern ist gescheitert." />,
    end: (
      <OrgDangerZone
        title="Gefahrenbereich"
        rows={[
          {
            title: "Seite löschen",
            description: "Das lässt sich nicht rückgängig machen.",
            action: { label: "Löschen", onPress: fn() },
          },
        ]}
      />
    ),
  },
};
