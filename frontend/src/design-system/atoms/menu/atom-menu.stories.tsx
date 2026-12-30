import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { AtomMenu } from "./atom-menu.tsx";

const meta = {
  title: "Atoms/Menu",
  component: AtomMenu,
  args: {
    label: "Aktionen für Max Mustermann",
    groups: [
      [
        {
          id: "edit",
          label: "Bearbeiten",
          onAction: fn(),
          appearance: "default",
        },
        { id: "copy", label: "Duplizieren", onAction: fn() },
      ],
      [
        {
          id: "delete",
          label: "Löschen",
          onAction: fn(),
          appearance: "danger",
        },
      ],
    ],
  },
} satisfies Meta<typeof AtomMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Icon: Story = {
  args: { appearance: "icon" },
  play: async ({ canvas }) => {
    for (const trigger of canvas.getAllByRole("button", {
      name: "Aktionen für Max Mustermann",
    })) {
      await expect(trigger).toHaveAttribute("aria-haspopup", "true");
    }
  },
};

export const Button: Story = {
  args: { appearance: "button", label: "Exportieren" },
};

export const Block: Story = {
  args: {
    appearance: "block",
    label: "Konto",
    trigger: "Anna Schmidt",
  },
};

export const Open: Story = {
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", {
      name: "Aktionen für Max Mustermann",
    });
    await userEvent.click(trigger);
    const menu = await screen.findByRole("menu", {
      name: "Aktionen für Max Mustermann",
    });
    await expect(within(menu).getAllByRole("menuitem")).toHaveLength(3);
    await expect(within(menu).getByRole("separator")).toBeInTheDocument();
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Bearbeiten" }),
    );
    await expect(args.groups[0]?.[0]?.onAction).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    // Opens again for the screenshot.
    await userEvent.click(trigger);
    await screen.findByRole("menu");
  },
};

export const DisabledAction: Story = {
  args: {
    groups: [
      [
        { id: "edit", label: "Bearbeiten", onAction: fn() },
        {
          id: "discharge",
          label: "Dechargieren",
          onAction: fn(),
          isDisabled: true,
        },
      ],
    ],
  },
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", {
      name: "Aktionen für Max Mustermann",
    });
    await userEvent.click(trigger);
    const menu = await screen.findByRole("menu", {
      name: "Aktionen für Max Mustermann",
    });
    const disabled = within(menu).getByRole("menuitem", {
      name: "Dechargieren",
    });
    await expect(disabled).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(disabled);
    await expect(args.groups[0]?.[1]?.onAction).not.toHaveBeenCalled();
  },
};

/**
 * A disabled action says below its label why it cannot be chosen; the
 * reason is part of its name.
 */
export const DisabledWithReason: Story = {
  args: {
    groups: [
      [{ id: "edit", label: "Bearbeiten", onAction: fn() }],
      [
        {
          id: "delete",
          label: "Löschen",
          onAction: fn(),
          appearance: "danger",
          isDisabled: true,
          description: "In 12 Einträgen verwendet, daher nicht löschbar",
        },
      ],
    ],
  },
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", {
      name: "Aktionen für Max Mustermann",
    });
    await userEvent.click(trigger);
    const menu = await screen.findByRole("menu", {
      name: "Aktionen für Max Mustermann",
    });
    const disabled = within(menu).getByRole("menuitem", {
      name: "Löschen In 12 Einträgen verwendet, daher nicht löschbar",
    });
    await expect(disabled).toHaveAttribute("aria-disabled", "true");
  },
};

export const KeyboardDanger: Story = {
  args: { appearance: "button", label: "Mitglied" },
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Mitglied" });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const menu = await screen.findByRole("menu", { name: "Mitglied" });
    await expect(
      within(menu).getByRole("menuitem", { name: "Bearbeiten" }),
    ).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    const remove = within(menu).getByRole("menuitem", { name: "Löschen" });
    await expect(remove).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.groups[1]?.[0]?.onAction).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
