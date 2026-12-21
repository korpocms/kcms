import type { Meta, StoryObj } from "@storybook/react-vite";
import { SwitchField } from "react-aria-components";
import { expect, fn, userEvent } from "storybook/test";
import { AtomSwitch } from "./atom-switch.tsx";

const onChange = fn();

/**
 * A switch takes its selection from a switch field, so the stories place
 * it in one.
 */
const meta = {
  title: "Atoms/Switch",
  component: AtomSwitch,
  args: {
    label: "Öffentlich sichtbar",
  },
} satisfies Meta<typeof AtomSwitch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Off: Story = {
  render: (args) => (
    <SwitchField onChange={onChange}>
      <AtomSwitch {...args} />
    </SwitchField>
  ),
  play: async ({ canvas }) => {
    const [toggle] = canvas.getAllByRole("switch", {
      name: "Öffentlich sichtbar",
    });
    await expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await expect(onChange).toHaveBeenCalledWith(true);
  },
};

export const On: Story = {
  render: (args) => (
    <SwitchField defaultSelected>
      <AtomSwitch {...args} />
    </SwitchField>
  ),
  play: async ({ canvas }) => {
    for (const toggle of canvas.getAllByRole("switch")) {
      await expect(toggle).toBeChecked();
    }
  },
};

export const Disabled: Story = {
  render: (args) => (
    <SwitchField isDisabled>
      <AtomSwitch {...args} />
    </SwitchField>
  ),
  play: async ({ canvas }) => {
    for (const toggle of canvas.getAllByRole("switch")) {
      await expect(toggle).toBeDisabled();
    }
  },
};

export const DisabledOn: Story = {
  render: (args) => (
    <SwitchField isDisabled defaultSelected>
      <AtomSwitch {...args} />
    </SwitchField>
  ),
};

export const LongLabel: Story = {
  args: {
    label:
      "Mitglieder dürfen ihre Anschrift und Telefonnummer im Mitgliederverzeichnis für alle anderen Mitglieder sichtbar machen",
  },
  render: (args) => (
    <SwitchField>
      <AtomSwitch {...args} />
    </SwitchField>
  ),
};

export const Focused: Story = {
  render: (args) => (
    <SwitchField>
      <AtomSwitch {...args} />
    </SwitchField>
  ),
  play: async ({ canvas }) => {
    const [toggle] = canvas.getAllByRole("switch");
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
  },
};
