import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import { MolTitleMessage } from "../../molecules/title-message/mol-title-message.tsx";
import { TemplateSettings } from "./template-settings.tsx";

const meta = {
  title: "Templates/Settings",
  component: TemplateSettings,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    header: (
      <MolTitleMessage
        title="Einstellungen"
        message="Lege fest, wie die Seite heißt und wer Nachrichten erhält."
        titleElement="h1"
      />
    ),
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
          </>
        ),
      },
      {
        title: "Benachrichtigungen",
        description: "An diese Adresse gehen Hinweise des Systems.",
        fields: (
          <>
            <MolTextField
              label="E-Mail-Adresse"
              type="email"
              value=""
              onChange={fn()}
            />
            <AtomButton label="Speichern" appearance="primary" />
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
  },
};
