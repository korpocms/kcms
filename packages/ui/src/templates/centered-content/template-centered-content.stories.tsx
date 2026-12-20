import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MolTitleMessage } from "../../molecules/title-message/mol-title-message.tsx";
import { TemplateCenteredContent } from "./template-centered-content.tsx";

const meta = {
  title: "Templates/CenteredContent",
  component: TemplateCenteredContent,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    content: (
      <MolTitleMessage
        title="Seite nicht gefunden"
        message="Die Adresse ist veraltet oder falsch geschrieben."
        titleElement="h1"
      />
    ),
  },
} satisfies Meta<typeof TemplateCenteredContent>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithContent: Story = {
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Seite nicht gefunden",
    })) {
      await expect(heading).toBeVisible();
    }
  },
};
