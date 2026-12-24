import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { OrgActionBar } from "./org-action-bar.tsx";

const meta = {
  title: "Organisms/ActionBar",
  component: OrgActionBar,
  args: {
    label: "Auswahl",
    children: (
      <>
        <AtomText text="3 ausgewählt" font="label" />
        <AtomButton
          label="Herunterladen"
          appearance="secondary"
          onPress={() => undefined}
        />
        <AtomButton
          label="Endgültig löschen …"
          appearance="danger"
          onPress={() => undefined}
        />
      </>
    ),
  },
} satisfies Meta<typeof OrgActionBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Actions: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("group", { name: "Auswahl" }),
    ).toHaveLength(2);
  },
};
