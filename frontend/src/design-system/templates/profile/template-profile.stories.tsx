import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { OrgDataSection } from "../../organisms/data-section/org-data-section.tsx";
import { TemplateProfile } from "./template-profile.tsx";

const meta = {
  title: "Templates/Profile",
  component: TemplateProfile,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    header: {
      title: "Bernd Bauer",
      description: "Bursch",
      back: { label: "Personen", onPress: fn() },
    },
    sections: (
      <>
        <OrgDataSection
          title="Kartellverband"
          rows={[{ label: "KV-Nummer", value: "B1234" }]}
          links={[{ label: "Profil im KV-Intern", href: "#" }]}
          action={{ label: "Bearbeiten", onPress: fn() }}
        />
        <OrgDataSection
          title="Kontakt"
          rows={[{ label: "E-Mail", value: "bernd@example.test" }]}
        />
      </>
    ),
  },
} satisfies Meta<typeof TemplateProfile>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Sections: Story = {
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Bernd Bauer",
    })) {
      await expect(heading).toBeVisible();
    }
    for (const heading of canvas.getAllByRole("heading", {
      level: 2,
      name: "Kartellverband",
    })) {
      await expect(heading).toBeVisible();
    }
  },
};

/** The facts stand beside the description, above it on a phone. */
export const WithAside: Story = {
  args: {
    header: {
      title: "Weihnachtskneipe",
      description: "Sa, 16.01.2027, 20 Uhr c.t.",
      leading: { kind: "date", day: "16", month: "Jan." },
      back: { label: "Veranstaltungen", onPress: fn() },
    },
    sections: (
      <OrgDataSection
        title="Beschreibung"
        rows={[
          {
            label: "Ablauf",
            value:
              "Wir feiern das Ende des Jahres mit Liedern, Reden und einem gemeinsamen Essen.",
          },
        ]}
      />
    ),
    aside: (
      <OrgDataSection
        title="Details"
        rows={[
          { label: "Wann", value: "Sa, 16.01.2027, 20 Uhr c.t." },
          { label: "Ort", value: "Kneipsaal" },
          { label: "Kleidung", value: "Vollwichs" },
        ]}
      />
    ),
  },
};
