import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { OrgItemList } from "./org-item-list.tsx";

const meta = {
  title: "Organisms/ItemList",
  component: OrgItemList,
  args: {
    label: "Mitglieder",
    emptyText: "Noch keine Mitglieder.",
    items: [
      { id: "m-1", label: "Max Muster", detail: "Bursch" },
      { id: "m-2", label: "Erika Beispiel" },
    ],
  },
} satisfies Meta<typeof OrgItemList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Selectable: Story = {
  args: { selectedId: "m-1", onSelect: fn() },
  play: async ({ args, canvas }) => {
    const [current] = canvas.getAllByRole("button", { current: true });
    await expect(current).toHaveTextContent("Max Muster");
    const [other] = canvas.getAllByRole("button", { name: "Erika Beispiel" });
    await userEvent.click(other);
    await expect(args.onSelect).toHaveBeenCalledWith("m-2");
  },
};

export const Movable: Story = {
  args: { selectedId: "m-1", onSelect: fn(), onMove: fn() },
  play: async ({ args, canvas }) => {
    const [first] = canvas.getAllByRole("button", { name: /Max Muster/ });
    first.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect(args.onMove).toHaveBeenCalledWith("m-1", 1);
  },
};

export const WithAction: Story = {
  args: { action: { label: "Entfernen", onPress: fn() } },
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", { name: "Entfernen" });
    await userEvent.click(remove);
    await expect(args.action?.onPress).toHaveBeenCalledWith("m-1");
  },
};

export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Mitglieder.")).toHaveLength(2);
  },
};

export const Loading: Story = {
  args: { loadingLabel: "Mitglieder werden geladen" },
  play: async ({ canvas }) => {
    for (const list of canvas.getAllByRole("list", { name: "Mitglieder" })) {
      await expect(list).toHaveAttribute("aria-busy", "true");
    }
    await expect(canvas.getAllByText("Mitglieder werden geladen")).toHaveLength(
      2,
    );
  },
};

const withBadges = [
  {
    id: "m-1",
    label: "Max Muster",
    detail: "Bursch",
    badges: [
      { label: "Administrator", tone: "primary" },
      { label: "Gesperrt", tone: "danger" },
    ],
  },
  {
    id: "m-2",
    label: "Erika Beispiel",
    badges: [
      { label: "Neu", tone: "neutral" },
      { label: "Aktiv", tone: "success" },
      { label: "Offen", tone: "warning" },
    ],
  },
] as const;

export const SelectableWithBadges: Story = {
  args: { items: withBadges, selectedId: "m-2", onSelect: fn() },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Gesperrt")).toHaveLength(2);
    const [option] = canvas.getAllByRole("button", { name: /Max Muster/ });
    await expect(option).toHaveTextContent("Gesperrt");
  },
};

export const StaticWithBadges: Story = {
  args: { items: withBadges },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Administrator")).toHaveLength(2);
  },
};

const edit = fn();
const remove = fn();

export const WithRowActions: Story = {
  args: {
    items: [
      {
        id: "m-1",
        label: "Max Muster",
        detail: "Bursch",
        actions: {
          label: "Aktionen für Max Muster",
          groups: [
            [{ id: "edit", label: "Bearbeiten", onAction: edit }],
            [
              {
                id: "remove",
                label: "Entfernen",
                onAction: remove,
                appearance: "danger",
              },
            ],
          ],
        },
      },
      { id: "m-2", label: "Erika Beispiel" },
    ],
  },
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", {
      name: "Aktionen für Max Muster",
    });
    await userEvent.click(trigger);
    const menu = await screen.findByRole("menu", {
      name: "Aktionen für Max Muster",
    });
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Entfernen" }),
    );
    await expect(remove).toHaveBeenCalled();
    await expect(edit).not.toHaveBeenCalled();
  },
};

export const SelectableStruck: Story = {
  args: {
    items: [
      { id: "e-1", label: "Stammtisch", detail: "Di, 08.12." },
      { id: "e-2", label: "Convent", detail: "So, 27.12.", isStruck: true },
    ],
    onSelect: fn(),
  },
  play: async ({ canvas }) => {
    for (const label of canvas.getAllByText("Convent")) {
      await expect(label).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

export const SelectableHighlighted: Story = {
  args: {
    items: [
      { id: "m-1", label: "Max Weber", highlights: [[4, 9]], detail: "Bursch" },
      { id: "m-2", label: "Erika Webermann", highlights: [[6, 11]] },
    ],
    selectedId: "m-1",
    onSelect: fn(),
  },
  play: async ({ canvas }) => {
    const [current] = canvas.getAllByRole("button", { current: true });
    await expect(current).toHaveTextContent("Max Weber");
    const marks = within(current as HTMLElement).getAllByText("Weber", {
      selector: "mark",
    });
    await expect(marks).toHaveLength(1);
  },
};

// An entry found only by a guess, such as Weyber for Weber, shows its
// highlights in the guess look, also while it is selected.
export const SelectableGuessed: Story = {
  args: {
    items: [
      {
        id: "m-1",
        label: "Max Weyber",
        highlights: [[4, 10]],
        isGuess: true,
        detail: "Bursch",
      },
      { id: "m-2", label: "Erika Webermann", highlights: [[6, 11]] },
    ],
    selectedId: "m-1",
    onSelect: fn(),
  },
  play: async ({ canvas }) => {
    const [current] = canvas.getAllByRole("button", { current: true });
    const [guess] = within(current as HTMLElement).getAllByText("Weyber", {
      selector: "mark",
    });
    await expect(
      getComputedStyle(guess as HTMLElement).textDecorationStyle,
    ).toBe("dotted");
    const [match] = canvas.getAllByText("Weber", { selector: "mark" });
    await expect(
      getComputedStyle(match as HTMLElement).textDecorationStyle,
    ).not.toBe("dotted");
  },
};
