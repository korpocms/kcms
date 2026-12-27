import type { Meta, StoryObj } from "@storybook/react-vite";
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
