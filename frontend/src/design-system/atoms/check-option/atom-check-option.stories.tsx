import type { Meta, StoryObj } from "@storybook/react-vite";
import { RadioGroup } from "react-aria-components";
import { expect, userEvent } from "storybook/test";
import { AtomCheckOption } from "./atom-check-option.tsx";

/**
 * A check option takes its choice from a radio group, so the stories
 * place it in one with an accessible name.
 */
const meta = {
  title: "Atoms/CheckOption",
  component: AtomCheckOption,
  args: { label: "Nachname", value: "name" },
} satisfies Meta<typeof AtomCheckOption>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Unselected: Story = {
  render: (args) => (
    <RadioGroup aria-label="Sortieren nach">
      <AtomCheckOption {...args} />
      <AtomCheckOption label="Status" value="status" />
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    const [option] = canvas.getAllByRole("radio", { name: "Nachname" });
    await expect(option).not.toBeChecked();
    await userEvent.click(option as HTMLElement);
    await expect(option).toBeChecked();
  },
};

export const Selected: Story = {
  render: (args) => (
    <RadioGroup aria-label="Sortieren nach" defaultValue="name">
      <AtomCheckOption {...args} />
      <AtomCheckOption label="Status" value="status" />
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("radio", { name: "Nachname" })) {
      await expect(option).toBeChecked();
    }
  },
};
