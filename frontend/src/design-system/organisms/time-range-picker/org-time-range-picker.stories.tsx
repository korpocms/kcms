import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, type ReactElement, useState } from "react";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { OrgTimeRangePicker } from "./org-time-range-picker.tsx";

const meta = {
  title: "Organisms/TimeRangePicker",
  component: OrgTimeRangePicker,
  args: {
    label: "Zeitraum",
    value: "Letzte 7 Tage",
    isChanged: false,
    isOpen: false,
    onOpenChange: fn(),
    quick: {
      title: "Schnellauswahl",
      choices: [
        { id: "5m", label: "Letzte 5 Minuten", shortLabel: "5 Min." },
        { id: "15m", label: "Letzte 15 Minuten", shortLabel: "15 Min." },
        { id: "30m", label: "Letzte 30 Minuten", shortLabel: "30 Min." },
        { id: "1h", label: "Letzte Stunde", shortLabel: "1 Std." },
        { id: "3h", label: "Letzte 3 Stunden", shortLabel: "3 Std." },
        { id: "6h", label: "Letzte 6 Stunden", shortLabel: "6 Std." },
        { id: "12h", label: "Letzte 12 Stunden", shortLabel: "12 Std." },
        { id: "24h", label: "Letzte 24 Stunden", shortLabel: "24 Std." },
        { id: "2d", label: "Letzte 2 Tage", shortLabel: "2 Tage" },
        { id: "7d", label: "Letzte 7 Tage", shortLabel: "7 Tage" },
        { id: "30d", label: "Letzte 30 Tage", shortLabel: "30 Tage" },
        { id: "90d", label: "Letzte 90 Tage (alle)", shortLabel: "90 Tage" },
      ],
      selectedId: "7d",
      onSelect: fn(),
    },
    exact: {
      title: "Genauer Zeitraum",
      fromLabel: "Von",
      toLabel: "Bis",
      hint: "Ohne Bis reicht der Zeitraum bis jetzt.",
      applyLabel: "Anwenden",
      orderError: "Bis muss nach Von liegen.",
      timeZone: "Europe/Berlin",
      from: "",
      to: "",
      onApply: fn(),
    },
  },
  render: (args) => <Stateful {...args} />,
} satisfies Meta<typeof OrgTimeRangePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Opens and closes the panel like a view model does. */
function Stateful(
  props: ComponentProps<typeof OrgTimeRangePicker>,
): ReactElement {
  const [isOpen, setOpen] = useState(props.isOpen);
  return (
    <OrgTimeRangePicker
      {...props}
      isOpen={isOpen}
      onOpenChange={(next) => {
        setOpen(next);
        props.onOpenChange(next);
      }}
      exact={{
        ...props.exact,
        onApply: (from, to) => {
          props.exact.onApply(from, to);
          setOpen(false);
        },
      }}
    />
  );
}

/** Opens the panel of the first copy and returns it. */
async function open(canvas: {
  getAllByRole: typeof screen.getAllByRole;
}): Promise<HTMLElement> {
  const [button] = canvas.getAllByRole("button", { name: /Letzte 7 Tage/ });
  await userEvent.click(button);
  return screen.findByRole("dialog", { name: "Zeitraum" });
}

export const Closed: Story = {
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: /Letzte 7 Tage/ });
    await userEvent.click(button);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
  },
};

/** Off its default range the button is tinted. */
export const Changed: Story = {
  args: {
    value: "15.12., 08:00 – jetzt",
    isChanged: true,
    quick: { ...meta.args.quick, selectedId: null },
    exact: { ...meta.args.exact, from: "2026-12-15T07:00:00.000Z" },
  },
  play: async ({ canvas }) => {
    const [button] = canvas.getAllByRole("button", {
      name: /15\.12\., 08:00 – jetzt/,
    });
    await expect(button).toBeVisible();
  },
};

/** Two columns beside the sidebar; on a phone the quick ranges first. */
export const Open: Story = {
  parameters: { overlay: true, screenshot: { widths: [390, 1280] } },
  play: async ({ canvas }) => {
    const panel = await open(canvas);
    await expect(
      within(panel).getByRole("heading", { name: "Schnellauswahl" }),
    ).toBeVisible();
    await expect(
      within(panel).getByRole("heading", { name: "Genauer Zeitraum" }),
    ).toBeVisible();
  },
};

/** Choosing a quick range selects it and closes the panel. */
export const ChoosingAQuickRange: Story = {
  play: async ({ args, canvas }) => {
    const panel = await open(canvas);
    await userEvent.click(
      within(panel).getByRole("button", {
        name: /^(Letzte 15 Minuten|15 Min\.)$/,
      }),
    );
    await expect(args.quick.onSelect).toHaveBeenCalledWith("15m");
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
  },
};

/** 08:00 and 18:30 in Berlin in January are 07:00 and 17:30 UTC. */
export const ApplyingAnExactRange: Story = {
  play: async ({ args, canvas }) => {
    const panel = await open(canvas);
    const [fromDay] = within(panel).getAllByRole("spinbutton", {
      name: /Tag, Von/,
    });
    await userEvent.click(fromDay);
    await userEvent.keyboard("160120270800");
    const [toDay] = within(panel).getAllByRole("spinbutton", {
      name: /Tag, Bis/,
    });
    await userEvent.click(toDay);
    await userEvent.keyboard("160120271830");
    await userEvent.click(
      within(panel).getByRole("button", { name: "Anwenden" }),
    );
    await expect(args.exact.onApply).toHaveBeenCalledWith(
      "2027-01-16T07:00:00.000Z",
      "2027-01-16T17:30:00.000Z",
    );
  },
};

/** An end before the start is not applied. */
export const RangeOutOfOrder: Story = {
  args: {
    exact: {
      ...meta.args.exact,
      from: "2027-01-16T10:00:00.000Z",
      to: "2027-01-16T08:00:00.000Z",
    },
  },
  play: async ({ args, canvas }) => {
    const panel = await open(canvas);
    await userEvent.click(
      within(panel).getByRole("button", { name: "Anwenden" }),
    );
    await expect(panel).toHaveTextContent("Bis muss nach Von liegen.");
    const [toDay] = within(panel).getAllByRole("spinbutton", {
      name: /Tag, Bis/,
    });
    await expect(toDay).toHaveAttribute("aria-invalid", "true");
    await expect(args.exact.onApply).not.toHaveBeenCalled();
  },
};
