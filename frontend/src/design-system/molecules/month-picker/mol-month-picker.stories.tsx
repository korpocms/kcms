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

/** The button keeps the width of its widest label while the label changes. */
export const WithSteadyWidth: Story = {
  args: {
    label: "Mai 2026",
    labelChoices: ["Mai 2026", "September 2026", "Dezember 2026"],
  },
  play: async ({ canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Mai 2026" });
    await expect(button).toBeVisible();
  },
};

/** Months outside the first and the last month cannot be chosen. */
export const WithLimits: Story = {
  args: {
    first: { year: 2026, month: 10 },
    last: { year: 2026, month: 12 },
  },
  parameters: { overlay: true, screenshot: { widths: [390] } },
  play: async ({ canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: /Monat wählen/ });
    await userEvent.click(button);
    const panel = await screen.findByRole("dialog", { name: "Monat wählen" });
    await expect(
      within(panel).getByRole("button", { name: "Sep" }),
    ).toBeDisabled();
    await expect(
      within(panel).getByRole("button", { name: "Okt" }),
    ).toBeEnabled();
    await expect(
      within(panel).getByRole("button", { name: "Folgejahr" }),
    ).toBeDisabled();
  },
};

/** Without the main emphasis, such as for a month other than today's. */
export const Secondary: Story = {
  args: { appearance: "secondary" },
};
