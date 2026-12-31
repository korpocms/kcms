import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { MolDateField } from "../../molecules/date-field/mol-date-field.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import { OrgFieldRow } from "./org-field-row.tsx";

const meta = {
  title: "Organisms/FieldRow",
  component: OrgFieldRow,
  args: {
    long: (
      <MolDateField
        label="Datum"
        value="2027-05-15"
        onChange={fn()}
        hint="Ohne Beginn gilt der Termin als ganztägig."
      />
    ),
    short: (
      <MolTextField label="Beginn (optional)" value="19:00" onChange={fn()} />
    ),
  },
} satisfies Meta<typeof OrgFieldRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DateAndTime: Story = {
  play: async ({ canvas }) => {
    const [date] = canvas.getAllByRole("group", { name: "Datum" });
    const [time] = canvas.getAllByRole("textbox", {
      name: "Beginn (optional)",
    });
    await expect(time.getBoundingClientRect().left).toBeGreaterThan(
      date.getBoundingClientRect().right,
    );
  },
};
