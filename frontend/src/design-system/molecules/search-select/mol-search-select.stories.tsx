import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, type ReactElement, useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { MolSearchSelect } from "./mol-search-select.tsx";

const meta = {
  title: "Molecules/SearchSelect",
  component: MolSearchSelect,
  args: {
    label: "Land",
    value: "Deutschland",
    options: ["Deutschland", "Österreich", "Schweiz", "Südafrika"],
    onChange: fn(),
  },
} satisfies Meta<typeof MolSearchSelect>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Chosen: Story = {
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByRole("combobox")) {
      await expect(input).toHaveValue("Deutschland");
    }
  },
};

/** Typing narrows the list without regard to case or accents. */
export const Searched: Story = {
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("combobox");
    await userEvent.clear(input);
    await userEvent.type(input, "osterr");
    const options = await screen.findAllByRole("option");
    await expect(options.map((option) => option.textContent)).toEqual([
      "Österreich",
    ]);
    await userEvent.click(options[0]);
    await expect(args.onChange).toHaveBeenCalledWith("Österreich");
    input.blur();
    await waitFor(() =>
      expect(screen.queryAllByRole("option")).toHaveLength(0),
    );
  },
};

export const WithError: Story = {
  args: { value: "", error: "Bitte fülle dieses Feld aus." },
};

/** Swatches show the colour each option names, hatched for an unknown one. */
export const WithSwatches: Story = {
  args: {
    label: "Grund",
    value: "Weiß",
    options: ["Kein Grund", "Grün", "Weiß", "Mint"],
    swatches: new Map([
      ["Grün", "#1E7B34"],
      ["Weiß", "#FFFFFF"],
      ["Mint", null],
    ]),
  },
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("combobox");
    await userEvent.click(input);
    const options = await screen.findAllByRole("option");
    await expect(
      options.map((option) => option.querySelector("svg") !== null),
    ).toEqual([false, true, true, true]);
    input.blur();
    await waitFor(() =>
      expect(screen.queryAllByRole("option")).toHaveLength(0),
    );
  },
};

/** Holds the choice like a view model does. */
function Stateful(props: ComponentProps<typeof MolSearchSelect>): ReactElement {
  const [value, setValue] = useState(props.value);
  return (
    <MolSearchSelect
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange(next);
      }}
    />
  );
}

/** An optional choice: emptying the field takes the chosen option back. */
export const Clearable: Story = {
  args: { hint: "Leer lassen, wenn es keines gibt.", isClearable: true },
  render: (args) => <Stateful {...args} />,
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("combobox");
    await expect(input).toHaveAccessibleDescription(
      "Leer lassen, wenn es keines gibt.",
    );
    await userEvent.clear(input);
    await expect(args.onChange).toHaveBeenLastCalledWith("");
    input.blur();
    await waitFor(() =>
      expect(screen.queryAllByRole("option")).toHaveLength(0),
    );
    await expect(input).toHaveValue("");
  },
};
