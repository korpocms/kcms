import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolTitleMessage } from "../../molecules/title-message/mol-title-message.tsx";
import { OrgNavigationList } from "../../organisms/navigation-list/org-navigation-list.tsx";
import { TemplateAppShell } from "./template-app-shell.tsx";

const meta = {
  title: "Templates/AppShell",
  component: TemplateAppShell,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    brand: <AtomText text="Corps Beispiel" font="label" />,
    navigation: (
      <OrgNavigationList
        label="Bereiche"
        items={[
          { label: "Übersicht", href: "#uebersicht", isCurrent: true },
          { label: "Termine", href: "#termine", isCurrent: false },
        ]}
      />
    ),
    actions: <AtomButton label="Abmelden" appearance="quiet" />,
    content: (
      <MolTitleMessage
        title="Noch keine Termine"
        message="Sobald ein Termin angelegt ist, erscheint er hier."
        titleElement="h1"
      />
    ),
  },
} satisfies Meta<typeof TemplateAppShell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithNavigation: Story = {
  play: async ({ canvas }) => {
    for (const list of canvas.getAllByRole("list", { name: "Bereiche" })) {
      await expect(list).toBeVisible();
    }
    for (const button of canvas.getAllByRole("button", { name: "Abmelden" })) {
      await expect(button).toBeVisible();
    }
    for (const heading of canvas.getAllByRole("heading", {
      name: "Noch keine Termine",
    })) {
      await expect(heading).toBeVisible();
    }
  },
};
