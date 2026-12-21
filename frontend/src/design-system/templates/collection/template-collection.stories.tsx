import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import { MolTitleMessage } from "../../molecules/title-message/mol-title-message.tsx";
import { TemplateCollection } from "./template-collection.tsx";

const meta = {
  title: "Templates/Collection",
  component: TemplateCollection,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    header: (
      <MolTitleMessage
        title="Einträge"
        message="Alle Einträge dieses Semesters."
        titleElement="h1"
      />
    ),
    content: (
      <MolTitleMessage
        title="Keine Treffer"
        message="Zu dieser Suche gibt es keinen Eintrag."
      />
    ),
  },
} satisfies Meta<typeof TemplateCollection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithToolbarAndFooter: Story = {
  args: {
    toolbar: (
      <>
        <MolTextField label="Suchen" value="" onChange={fn()} />
        <AtomButton label="Status" appearance="secondary" />
        <AtomButton label="Zurücksetzen" appearance="quiet" />
      </>
    ),
    footer: <AtomText text="Seite 1 von 3" font="body-small" color="muted" />,
  },
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Einträge",
    })) {
      await expect(heading).toBeVisible();
    }
    for (const field of canvas.getAllByRole("textbox", { name: "Suchen" })) {
      await expect(field).toBeVisible();
    }
  },
};

export const ContentOnly: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("textbox")).toBeNull();
    for (const heading of canvas.getAllByRole("heading", {
      name: "Keine Treffer",
    })) {
      await expect(heading).toBeVisible();
    }
  },
};
