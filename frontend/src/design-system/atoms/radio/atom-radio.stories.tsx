import type { Meta, StoryObj } from "@storybook/react-vite";
import { RadioGroup } from "react-aria-components";
import { expect, userEvent } from "storybook/test";
import { AtomRadio } from "./atom-radio.tsx";

/**
 * A radio takes its selection and validity from a radio group, so the
 * stories place it in one with an accessible name.
 */
const meta = {
  title: "Atoms/Radio",
  component: AtomRadio,
  args: {
    label: "Aktiv",
    value: "active",
  },
} satisfies Meta<typeof AtomRadio>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Unselected: Story = {
  render: (args) => (
    <RadioGroup aria-label="Status">
      <AtomRadio {...args} />
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    const [option] = canvas.getAllByRole("radio", { name: "Aktiv" });
    await expect(option).not.toBeChecked();
  },
};

export const Selected: Story = {
  render: (args) => (
    <RadioGroup aria-label="Status" defaultValue="active">
      <AtomRadio {...args} />
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("radio")) {
      await expect(option).toBeChecked();
    }
  },
};

export const Invalid: Story = {
  render: (args) => (
    <RadioGroup aria-label="Status" isInvalid validationBehavior="aria">
      <AtomRadio {...args} />
    </RadioGroup>
  ),
};

export const InvalidSelected: Story = {
  render: (args) => (
    <RadioGroup
      aria-label="Status"
      defaultValue="active"
      isInvalid
      validationBehavior="aria"
    >
      <AtomRadio {...args} />
    </RadioGroup>
  ),
};

export const Disabled: Story = {
  args: { isDisabled: true },
  render: (args) => (
    <RadioGroup aria-label="Status">
      <AtomRadio {...args} />
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole("radio")) {
      await expect(option).toBeDisabled();
    }
  },
};

export const DisabledSelected: Story = {
  args: { isDisabled: true },
  render: (args) => (
    <RadioGroup aria-label="Status" defaultValue="active">
      <AtomRadio {...args} />
    </RadioGroup>
  ),
};

export const Focused: Story = {
  render: (args) => (
    <RadioGroup aria-label="Status">
      <AtomRadio {...args} />
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    const [option] = canvas.getAllByRole("radio");
    await userEvent.tab();
    await expect(option).toHaveFocus();
  },
};

export const WithDescription: Story = {
  args: { description: "Nimmt an Veranstaltungen und Conventen teil." },
  render: (args) => (
    <RadioGroup aria-label="Status">
      <AtomRadio {...args} />
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    for (const text of canvas.getAllByText(
      "Nimmt an Veranstaltungen und Conventen teil.",
    )) {
      await expect(text).toBeVisible();
    }
  },
};
