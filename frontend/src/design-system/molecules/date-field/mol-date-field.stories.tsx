import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, type ReactElement, useState } from "react";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { MolDateField } from "./mol-date-field.tsx";

const meta = {
  title: "Molecules/DateField",
  component: MolDateField,
  args: {
    label: "Beginn",
    value: "",
    onChange: fn(),
  },
} satisfies Meta<typeof MolDateField>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Holds the value like a view model does, so typing builds up a date. */
function Stateful(props: ComponentProps<typeof MolDateField>): ReactElement {
  const [value, setValue] = useState(props.value);
  return (
    <MolDateField
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange(next);
      }}
    />
  );
}

export const Empty: Story = {
  render: (args) => <Stateful {...args} />,
  play: async ({ args, canvas }) => {
    const [day] = canvas.getAllByRole("spinbutton", { name: /Tag, Beginn/ });
    await userEvent.click(day);
    await userEvent.keyboard("01042026");
    await expect(args.onChange).toHaveBeenLastCalledWith("2026-04-01");
  },
};

export const Filled: Story = {
  args: { value: "2026-04-01" },
  play: async ({ canvas }) => {
    for (const group of canvas.getAllByRole("group", { name: "Beginn" })) {
      await expect(group).toHaveTextContent("01.04.2026");
    }
  },
};

export const WithHint: Story = {
  args: { hint: "Der erste Tag des Semesters." },
  play: async ({ canvas }) => {
    for (const group of canvas.getAllByRole("group", { name: "Beginn" })) {
      await expect(group).toHaveAccessibleDescription(
        "Der erste Tag des Semesters.",
      );
    }
  },
};

export const WithError: Story = {
  args: { error: "Bitte gib ein gültiges Datum an." },
  play: async ({ canvas }) => {
    for (const day of canvas.getAllByRole("spinbutton", {
      name: /Tag, Beginn/,
    })) {
      await expect(day).toHaveAttribute("aria-invalid", "true");
    }
  },
};

export const Required: Story = {
  args: { isRequired: true },
  play: async ({ canvas }) => {
    for (const day of canvas.getAllByRole("spinbutton", {
      name: /Tag, Beginn/,
    })) {
      await expect(day).toHaveAttribute("aria-required", "true");
    }
  },
};

export const CalendarOpen: Story = {
  args: { value: "2026-04-01" },
  parameters: { overlay: true },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: /Kalender/ });
    await userEvent.click(button);
    const grid = await screen.findByRole("grid");
    await userEvent.click(
      within(grid).getByRole("button", { name: /15\. April 2026/ }),
    );
    await expect(args.onChange).toHaveBeenCalledWith("2026-04-15");
    // Opens again for the screenshot.
    await userEvent.click(button);
    await screen.findByRole("grid");
  },
};

/** 19:15 UTC in January is 20:15 in Berlin, whatever the browser's zone. */
export const WithTime: Story = {
  args: {
    label: "Beginn",
    value: "2027-01-16T19:15:00.000Z",
    timeZone: "Europe/Berlin",
  },
  play: async ({ args, canvas }) => {
    const [hour] = canvas.getAllByRole("spinbutton", { name: /Stunde/ });
    const [minute] = canvas.getAllByRole("spinbutton", { name: /Minute/ });
    await expect(hour).toHaveTextContent("20");
    await expect(minute).toHaveTextContent("15");
    await userEvent.click(hour);
    await userEvent.keyboard("21");
    await expect(args.onChange).toHaveBeenLastCalledWith(
      "2027-01-16T20:15:00.000Z",
    );
  },
};
