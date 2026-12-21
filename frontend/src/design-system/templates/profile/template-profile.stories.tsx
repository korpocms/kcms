import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { OrgDataSection } from "../../organisms/data-section/org-data-section.tsx";
import { OrgPageHeader } from "../../organisms/page-header/org-page-header.tsx";
import { TemplateProfile } from "./template-profile.tsx";

const meta = {
  title: "Templates/Profile",
  component: TemplateProfile,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    header: (
      <OrgPageHeader
        title="Bernd Bauer"
        description="Bursch"
        primaryAction={{ label: "Profil bearbeiten", onPress: fn() }}
      />
    ),
    sections: (
      <>
        <OrgDataSection
          title="Kartellverband"
          rows={[{ label: "KV-Nummer", value: "B1234" }]}
          links={[{ label: "Profil im KV-Intern", href: "#" }]}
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
