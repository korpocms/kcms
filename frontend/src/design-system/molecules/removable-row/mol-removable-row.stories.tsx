import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolSearchSelect } from "../search-select/mol-search-select.tsx";
import { MolTextField } from "../text-field/mol-text-field.tsx";
import { narrow, wide } from "./mol-removable-row.stories.css.ts";
import { MolRemovableRow } from "./mol-removable-row.tsx";

const semester = (
  <MolSearchSelect
    label="Semester"
    value="WS 2014/15"
    options={["SoSe 2015", "WS 2014/15", "SoSe 2014"]}
    onChange={fn()}
    isRequired
  />
);

const meta = {
  title: "Molecules/RemovableRow",
  component: MolRemovableRow,
  args: {
    short: semester,
    long: (
      <MolTextField
        label="Station"
        value="Rezeption"
        onChange={fn()}
        isRequired
      />
    ),
    remove: { label: "Rezeption entfernen", onPress: fn() },
  },
  render: (args) => (
    <div className={wide}>
      <MolRemovableRow {...args} />
    </div>
  ),
} satisfies Meta<typeof MolRemovableRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", {
      name: "Rezeption entfernen",
    });
    const [input] = canvas.getAllByRole("textbox", { name: "Station" });
    await expect(Math.abs(middle(button) - middle(input))).toBeLessThan(1);
    await userEvent.click(button);
    await expect(args.remove.onPress).toHaveBeenCalledTimes(1);
    button.blur();
    await userEvent.unhover(button);
  },
};

/** The long field has a line of its own, so its value is not cut off. */
export const Narrow: Story = {
  args: {
    long: (
      <MolTextField
        label="Station"
        value="Bandverleihung"
        onChange={fn()}
        isRequired
      />
    ),
    remove: { label: "Bandverleihung entfernen", onPress: fn() },
  },
  render: (args) => (
    <div className={narrow}>
      <MolRemovableRow {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const [button] = canvas.getAllByRole("button", {
      name: "Bandverleihung entfernen",
    });
    const [semesterInput] = canvas.getAllByRole("combobox", {
      name: "Semester",
    });
    const [input] = canvas.getAllByRole("textbox", { name: "Station" });
    await expect(Math.abs(middle(button) - middle(semesterInput))).toBeLessThan(
      1,
    );
    await expect(input.getBoundingClientRect().top).toBeGreaterThan(
      semesterInput.getBoundingClientRect().bottom,
    );
    // From field to field, and only then to the button that removes them.
    input.focus();
    await userEvent.tab();
    await expect(button).toHaveFocus();
    button.blur();
  },
};

/** An error or hint below a field leaves the button beside the inputs. */
export const WithError: Story = {
  args: {
    long: (
      <MolTextField
        label="Station"
        value=""
        onChange={fn()}
        isRequired
        hint="Zum Beispiel Rezeption."
        error="Bitte gib an, was in diesem Semester war."
      />
    ),
    remove: { label: "Station entfernen", onPress: fn() },
  },
  play: async ({ canvas }) => {
    const [button] = canvas.getAllByRole("button", {
      name: "Station entfernen",
    });
    const [semesterInput] = canvas.getAllByRole("combobox", {
      name: "Semester",
    });
    const [input] = canvas.getAllByRole("textbox", { name: "Station" });
    await expect(Math.abs(middle(button) - middle(input))).toBeLessThan(1);
    await expect(middle(semesterInput)).toBe(middle(input));
  },
};

function middle(element: HTMLElement): number {
  const box = element.getBoundingClientRect();
  return box.top + box.height / 2;
}
