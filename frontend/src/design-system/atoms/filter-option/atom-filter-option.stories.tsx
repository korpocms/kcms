import type { Meta, StoryObj } from "@storybook/react-vite";
import { CheckboxGroup } from "react-aria-components";
import { expect, fn, userEvent } from "storybook/test";
import { AtomFilterOption } from "./atom-filter-option.tsx";

/**
 * A filter option takes its state from a checkbox group, so the stories
 * place it in one with an accessible name.
 */
const meta = {
  title: "Atoms/FilterOption",
  component: AtomFilterOption,
  args: {
    label: "Fux (8)",
    value: "fux",
    only: "nur",
    onOnly: fn(),
  },
  render: (args) => (
    <CheckboxGroup aria-label="Status" defaultValue={["fux"]}>
      <AtomFilterOption {...args} />
    </CheckboxGroup>
  ),
} satisfies Meta<typeof AtomFilterOption>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Checked: Story = {
  play: async ({ args, canvas }) => {
    const [option] = canvas.getAllByRole("checkbox", { name: "Fux (8)" });
    await expect(option).toBeChecked();
    const [only] = canvas.getAllByRole("button", { name: "nur Fux (8)" });
    await userEvent.click(only as HTMLElement);
    await expect(args.onOnly).toHaveBeenCalledTimes(1);
  },
};

/** Without onOnly, as for the only option of a group, no button shows. */
export const WithoutOnly: Story = {
  args: { onOnly: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
};
