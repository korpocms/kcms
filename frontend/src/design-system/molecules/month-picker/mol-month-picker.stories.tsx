import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { MolMonthPicker } from "./mol-month-picker.tsx";

const meta = {
  title: "Molecules/MonthPicker",
  component: MolMonthPicker,
  args: {
    label: "Monat wählen",
    year: 2026,
    month: 12,
    monthNames: [
      "Jan",
      "Feb",
      "Mär",
      "Apr",
      "Mai",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Okt",
      "Nov",
      "Dez",
    ],
    previousYearLabel: "Vorjahr",
    nextYearLabel: "Folgejahr",
    onSelect: fn(),
  },
} satisfies Meta<typeof MolMonthPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const Open: Story = {
  parameters: { overlay: true, screenshot: { widths: [390, 1280] } },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: /Monat wählen/ });
    await userEvent.click(button);
    const panel = await screen.findByRole("dialog", { name: "Monat wählen" });
    await userEvent.click(
      within(panel).getByRole("button", { name: "Folgejahr" }),
    );
    await userEvent.click(within(panel).getByRole("button", { name: "Mär" }));
    await expect(args.onSelect).toHaveBeenCalledWith(2027, 3);
    // Opens again for the screenshot.
    await userEvent.click(button);
    await screen.findByRole("dialog", { name: "Monat wählen" });
  },
};
