import { parseDate } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatePicker } from "react-aria-components";
import { expect, userEvent } from "storybook/test";
import { AtomDateInput } from "./atom-date-input.tsx";

/**
 * The input takes its label and validity from a date picker, so the
 * stories place it in one with an accessible name.
 */
const meta = {
  title: "Atoms/DateInput",
  component: AtomDateInput,
} satisfies Meta<typeof AtomDateInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  render: () => (
    <DatePicker aria-label="Beginn">
      <AtomDateInput />
    </DatePicker>
  ),
  play: async ({ canvas }) => {
    const [day] = canvas.getAllByRole("spinbutton", { name: /Tag/ });
    await userEvent.click(day);
    await userEvent.keyboard("4");
    await expect(day).toHaveTextContent("4");
    day.blur();
  },
};

export const Filled: Story = {
  render: () => (
    <DatePicker aria-label="Beginn" defaultValue={parseDate("2026-04-01")}>
      <AtomDateInput />
    </DatePicker>
  ),
  play: async ({ canvas }) => {
    for (const year of canvas.getAllByRole("spinbutton", { name: /Jahr/ })) {
      await expect(year).toHaveTextContent("2026");
    }
  },
};

export const Invalid: Story = {
  render: () => (
    <DatePicker aria-label="Beginn" isInvalid validationBehavior="aria">
      <AtomDateInput />
    </DatePicker>
  ),
  play: async ({ canvas }) => {
    for (const day of canvas.getAllByRole("spinbutton", { name: /Tag/ })) {
      await expect(day).toHaveAttribute("aria-invalid", "true");
    }
  },
};
