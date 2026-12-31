import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolNotice } from "../../molecules/notice/mol-notice.tsx";
import { OrgSwitchSection } from "./org-switch-section.tsx";

const onChange = fn();

const meta = {
  title: "Organisms/SwitchSection",
  component: OrgSwitchSection,
  args: {
    title: "Benachrichtigungen",
    rows: [
      {
        id: "dates",
        label: "Neue Termine",
        description: "Eine Mail, sobald ein Termin angelegt wird.",
        value: { kind: "switch", isSelected: true, onChange },
      },
      {
        id: "photos",
        label: "Neue Fotos",
        value: { kind: "switch", isSelected: false, onChange },
      },
      {
        id: "security",
        label: "Sicherheit",
        description: "Zum Beispiel, wenn sich dein Passwort ändert.",
        value: { kind: "text", text: "Diese Mails bekommt jeder." },
      },
    ],
  },
} satisfies Meta<typeof OrgSwitchSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    onChange.mockClear();
    const [dates] = canvas.getAllByRole("switch", { name: "Neue Termine" });
    await expect(dates).toBeChecked();
    await expect(dates).toHaveAccessibleDescription(
      "Eine Mail, sobald ein Termin angelegt wird.",
    );
    await userEvent.click(dates);
    await expect(onChange).toHaveBeenCalledWith(false);
    await expect(
      canvas.queryAllByRole("switch", { name: "Sicherheit" }),
    ).toHaveLength(0);
  },
};

export const WithNotice: Story = {
  args: {
    notice: (
      <MolNotice
        tone="danger"
        text="Das hat gerade nicht geklappt. Bitte versuche es erneut."
      />
    ),
  },
};
