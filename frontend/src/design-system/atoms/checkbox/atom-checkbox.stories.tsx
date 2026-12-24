import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";
import { CheckboxField } from "react-aria-components";
import { expect, fn, userEvent } from "storybook/test";
import { AtomCheckbox } from "./atom-checkbox.tsx";

const onChange = fn();

/**
 * A checkbox takes its state from a checkbox field, so each story places
 * it in a field with that state.
 */
function inField(
  field: Omit<ComponentProps<typeof CheckboxField>, "children">,
): (args: ComponentProps<typeof AtomCheckbox>) => ReactElement {
  return (args) => (
    <CheckboxField validationBehavior="aria" {...field}>
      <AtomCheckbox {...args} />
    </CheckboxField>
  );
}

const meta = {
  title: "Atoms/Checkbox",
  component: AtomCheckbox,
  args: {
    label: "Newsletter abonnieren",
  },
} satisfies Meta<typeof AtomCheckbox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {
  render: inField({ onChange }),
  play: async ({ canvas }) => {
    const [checkbox] = canvas.getAllByRole("checkbox", {
      name: "Newsletter abonnieren",
    });
    await expect(checkbox).not.toBeChecked();
    await userEvent.click(checkbox);
    await expect(onChange).toHaveBeenCalledWith(true);
  },
};

export const Checked: Story = {
  render: inField({ defaultSelected: true }),
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toBeChecked();
    }
  },
};

export const Indeterminate: Story = {
  args: { label: "Alle auswählen" },
  render: inField({ isIndeterminate: true }),
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toBePartiallyChecked();
    }
  },
};

export const Invalid: Story = {
  args: { label: "Ich stimme der Satzung zu" },
  render: inField({ isInvalid: true }),
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toHaveAttribute("aria-invalid", "true");
    }
  },
};

export const InvalidChecked: Story = {
  args: { label: "Ich stimme der Satzung zu" },
  render: inField({ isInvalid: true, defaultSelected: true }),
};

export const Disabled: Story = {
  render: inField({ isDisabled: true }),
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox")) {
      await expect(checkbox).toBeDisabled();
    }
  },
};

export const DisabledChecked: Story = {
  render: inField({ isDisabled: true, defaultSelected: true }),
};

export const LongLabel: Story = {
  args: {
    label:
      "Ich bin damit einverstanden, dass mein Name und meine Anschrift im Mitgliederverzeichnis für alle Mitglieder sichtbar sind.",
  },
  render: inField({}),
};

export const Focused: Story = {
  render: inField({}),
  play: async ({ canvas }) => {
    const [checkbox] = canvas.getAllByRole("checkbox");
    await userEvent.tab();
    await expect(checkbox).toHaveFocus();
  },
};

/** The label only for assistive technology, such as on a picture. */
export const LabelHidden: Story = {
  args: { label: "Foto auswählen", isLabelHidden: true },
  render: inField({ defaultSelected: true }),
  play: async ({ canvas }) => {
    for (const checkbox of canvas.getAllByRole("checkbox", {
      name: "Foto auswählen",
    })) {
      await expect(checkbox).toBeChecked();
    }
  },
};
