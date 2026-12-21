import { parseDate } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatePicker, Label } from "react-aria-components";
import { expect, screen, userEvent, within } from "storybook/test";
import { AtomDateInput } from "../date-input/atom-date-input.tsx";
import { AtomCalendar } from "./atom-calendar.tsx";

/**
 * The calendar takes its value and open state from a date picker, so the
 * stories place it in one with an input that opens it.
 */
const meta = {
  title: "Atoms/Calendar",
  component: AtomCalendar,
  parameters: { overlay: true },
  render: () => (
    <DatePicker defaultValue={parseDate("2026-04-01")}>
      <Label>Beginn</Label>
      <AtomDateInput />
      <AtomCalendar />
    </DatePicker>
  ),
} satisfies Meta<typeof AtomCalendar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Open: Story = {
  play: async ({ canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: /Kalender/ });
    await userEvent.click(button);
    const grid = await screen.findByRole("grid");
    await expect(grid).toHaveAccessibleName(/April 2026/);
    await userEvent.click(
      within(grid).getByRole("button", { name: /15\. April 2026/ }),
    );
    const [day] = canvas.getAllByRole("spinbutton", { name: /Tag/ });
    await expect(day).toHaveTextContent("15");
    // Opens again for the screenshot.
    await userEvent.click(button);
    await screen.findByRole("grid");
  },
};
