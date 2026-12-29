import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import {
  OrgSortableGroups,
  type SortableGroup,
} from "./org-sortable-groups.tsx";

const groupOf = (name: string): SortableGroup => ({
  id: name,
  title: name,
  fields: <MolTextField label="Text" value={name} onChange={fn()} />,
  moveUpLabel: `${name} nach oben`,
  moveDownLabel: `${name} nach unten`,
  removeLabel: `${name} entfernen`,
});

const meta = {
  title: "Organisms/SortableGroups",
  component: OrgSortableGroups,
  args: {
    label: "Bausteine",
    emptyText: "Noch keine Bausteine.",
    groups: ["Einleitung", "Geschichte", "Kontakt"].map(groupOf),
    onMove: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof OrgSortableGroups>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [first] = canvas.getAllByRole("list", { name: "Bausteine" });
    const list = within(first as HTMLElement);
    await userEvent.click(
      list.getByRole("button", { name: "Geschichte nach oben" }),
    );
    await expect(args.onMove).toHaveBeenLastCalledWith("Geschichte", 0);
    await userEvent.click(
      list.getByRole("button", { name: "Geschichte entfernen" }),
    );
    await expect(args.onRemove).toHaveBeenLastCalledWith("Geschichte");
    (document.activeElement as HTMLElement).blur();
  },
};

export const Empty: Story = {
  args: { groups: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Bausteine.")[0]).toBeVisible();
  },
};

/** The buttons move and remove groups from the keyboard and keep the focus. */
export const MovedByKeyboard: Story = {
  render: (args) => {
    const [names, setNames] = useState(["Einleitung", "Geschichte", "Kontakt"]);
    return (
      <OrgSortableGroups
        {...args}
        groups={names.map(groupOf)}
        onMove={(id, toIndex) =>
          setNames((current) => {
            const others = current.filter((name) => name !== id);
            return [...others.slice(0, toIndex), id, ...others.slice(toIndex)];
          })
        }
        onRemove={(id) =>
          setNames((current) => current.filter((name) => name !== id))
        }
      />
    );
  },
  play: async ({ canvas }) => {
    const [first] = canvas.getAllByRole("list", { name: "Bausteine" });
    const list = within(first as HTMLElement);
    const titles = () =>
      list
        .getAllByRole("textbox")
        .map((input) => (input as HTMLInputElement).value);
    const down = list.getByRole("button", { name: "Einleitung nach unten" });
    down.focus();
    await userEvent.keyboard("{Enter}");
    await expect(titles()).toEqual(["Geschichte", "Einleitung", "Kontakt"]);
    await expect(down).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(titles()).toEqual(["Geschichte", "Kontakt", "Einleitung"]);
    await expect(down).toHaveFocus();
    list.getByRole("button", { name: "Geschichte entfernen" }).focus();
    await userEvent.keyboard("{Enter}");
    await expect(titles()).toEqual(["Kontakt", "Einleitung"]);
    await expect(list.getAllByRole("listitem")[0]).toHaveFocus();
  },
};
