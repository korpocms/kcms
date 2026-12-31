import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactElement, useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { MolSearchSelect } from "../../molecules/search-select/mol-search-select.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import { narrow } from "./org-removable-rows.stories.css.ts";
import {
  OrgRemovableRows,
  type RemovableRowItem,
} from "./org-removable-rows.tsx";

const row = (
  semester: string,
  title: string,
  further?: RemovableRowItem["further"],
): RemovableRowItem => ({
  id: title,
  short: (
    <MolSearchSelect
      label="Semester"
      value={semester}
      options={["WS 2016/17", "SoSe 2016", "WS 2014/15"]}
      onChange={fn()}
      isRequired
    />
  ),
  long: (
    <MolTextField label="Station" value={title} onChange={fn()} isRequired />
  ),
  remove: { label: `${title} entfernen`, onPress: fn() },
  further: further ?? {
    kind: "button",
    label: "Bemerkung hinzufügen",
    accessibleLabel: `Bemerkung hinzufügen: ${title}`,
    onPress: fn(),
  },
});

const note = (value: string): RemovableRowItem["further"] => ({
  kind: "field",
  field: <MolTextField label="Bemerkung" value={value} onChange={fn()} />,
});

const meta = {
  title: "Organisms/RemovableRows",
  component: OrgRemovableRows,
  args: {
    title: "Stationen",
    rows: [
      row("WS 2014/15", "Rezeption"),
      row("WS 2016/17", "Consenior", note("Im Jubiläumssemester")),
    ],
    add: { label: "Station hinzufügen", state: "enabled", onPress: fn() },
  },
} satisfies Meta<typeof OrgRemovableRows>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("group", { name: "Stationen" })[0],
    ).toBeVisible();
    const [button] = canvas.getAllByRole("button", {
      name: "Station hinzufügen",
    });
    await userEvent.click(button);
    await expect(args.add.onPress).toHaveBeenCalledTimes(1);
    button.blur();
    await userEvent.unhover(button);
  },
};

export const Narrow: Story = {
  render: (args) => (
    <div className={narrow}>
      <OrgRemovableRows {...args} />
    </div>
  ),
};

/** Full, so no further row can be added. */
export const Full: Story = {
  args: {
    add: { label: "Station hinzufügen", state: "disabled", onPress: fn() },
  },
};

/** Rows of two fields only, with nothing more to add to them. */
export const WithoutFurther: Story = {
  args: {
    rows: [
      { ...row("WS 2014/15", "Rezeption"), further: undefined },
      { ...row("WS 2016/17", "Consenior"), further: undefined },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("button", { name: /^Bemerkung hinzufügen/ }),
    ).toBeNull();
  },
};

export const Pending: Story = {
  args: {
    add: { label: "Station hinzufügen", state: "pending", onPress: fn() },
  },
};

export const WithoutRows: Story = {
  args: { rows: [] },
};

/** The revealed field takes the focus of the button it replaces. */
export const Revealing: Story = {
  render: () => <RevealingRow />,
  play: async ({ canvas }) => {
    const [button] = canvas.getAllByRole("button", {
      name: "Bemerkung hinzufügen: Rezeption",
    });
    await userEvent.click(button);
    const [field] = canvas.getAllByRole("textbox", { name: "Bemerkung" });
    await expect(field).toHaveFocus();
  },
};

/** What is typed stays in its row when the one before it is removed. */
export const RemovingInTheMiddle: Story = {
  render: () => <ShrinkingRows />,
  play: async ({ canvas }) => {
    const last = canvas.getAllByRole("combobox", { name: "Semester" })[2];
    await userEvent.type(last, "{Backspace}{Escape}");
    const [button] = canvas.getAllByRole("button", {
      name: "Burschung entfernen",
    });
    await userEvent.click(button);
    await expect(
      canvas
        .getAllByRole("textbox", { name: "Station" })
        .slice(0, 2)
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(["Rezeption", "Consenior"]);
    await expect(canvas.getAllByRole("combobox", { name: "Semester" })[1]).toBe(
      last,
    );
    await expect(last).toHaveValue("WS 2016/17");
    // The focus moves to the row that takes the place of the removed one.
    await userEvent.tab();
    await expect(last).toHaveFocus();
    last.blur();
  },
};

function ShrinkingRows(): ReactElement {
  const [steps, setSteps] = useState<readonly (readonly [string, string])[]>([
    ["WS 2014/15", "Rezeption"],
    ["SoSe 2016", "Burschung"],
    ["WS 2016/17", "Consenior"],
  ]);
  return (
    <OrgRemovableRows
      title="Stationen"
      rows={steps.map(([semester, title]) => ({
        ...row(semester, title),
        remove: {
          label: `${title} entfernen`,
          onPress: () =>
            setSteps((current) => current.filter(([, name]) => name !== title)),
        },
      }))}
      add={{ label: "Station hinzufügen", state: "enabled", onPress: fn() }}
    />
  );
}

function RevealingRow(): ReactElement {
  const [isShown, setShown] = useState(false);
  return (
    <OrgRemovableRows
      title="Stationen"
      rows={[
        row(
          "WS 2014/15",
          "Rezeption",
          isShown
            ? note("")
            : {
                kind: "button",
                label: "Bemerkung hinzufügen",
                accessibleLabel: "Bemerkung hinzufügen: Rezeption",
                onPress: () => setShown(true),
              },
        ),
      ]}
      add={{ label: "Station hinzufügen", state: "enabled", onPress: fn() }}
    />
  );
}
