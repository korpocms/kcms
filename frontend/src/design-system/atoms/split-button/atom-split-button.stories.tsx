import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomSplitButton } from "./atom-split-button.tsx";

const meta = {
  title: "Atoms/Split Button",
  component: AtomSplitButton,
  args: {
    label: "Neue Veranstaltung",
    menuLabel: "Weitere Möglichkeiten",
    onPress: fn(),
    groups: [[{ id: "charge", label: "Neuer Chargiertermin", onAction: fn() }]],
  },
} satisfies Meta<typeof AtomSplitButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: { appearance: "primary", state: "enabled" },
};

export const Secondary: Story = {
  args: {
    appearance: "secondary",
    label: "Exportieren",
    menuLabel: "Weitere Formate",
    groups: [
      [
        { id: "pdf", label: "Als PDF", onAction: fn() },
        { id: "csv", label: "Als CSV", onAction: fn() },
      ],
    ],
  },
};

export const WithGlyph: Story = {
  args: { leadingGlyph: glyphs.plus },
};

export const Pending: Story = {
  args: { state: "pending" },
  play: async ({ args, canvas }) => {
    const [main] = canvas.getAllByRole("button", {
      name: "Neue Veranstaltung",
    });
    await expect(main).toHaveAttribute("data-pending", "true");
    await userEvent.click(main);
    await expect(args.onPress).not.toHaveBeenCalled();
    const [menuPart] = canvas.getAllByRole("button", {
      name: "Weitere Möglichkeiten",
    });
    await expect(menuPart).toBeDisabled();
    await userEvent.click(menuPart, { pointerEventsCheck: 0 });
    await expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  },
};

export const Disabled: Story = {
  args: { state: "disabled" },
  play: async ({ args, canvas }) => {
    const [main] = canvas.getAllByRole("button", {
      name: "Neue Veranstaltung",
    });
    await expect(main).toBeDisabled();
    await userEvent.click(main, { pointerEventsCheck: 0 });
    await expect(args.onPress).not.toHaveBeenCalled();
    const [menuPart] = canvas.getAllByRole("button", {
      name: "Weitere Möglichkeiten",
    });
    await expect(menuPart).toBeDisabled();
    await userEvent.click(menuPart, { pointerEventsCheck: 0 });
    await expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  },
};

export const Open: Story = {
  play: async ({ args, canvas }) => {
    const [main] = canvas.getAllByRole("button", {
      name: "Neue Veranstaltung",
    });
    await userEvent.click(main);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    await expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    const [menuPart] = canvas.getAllByRole("button", {
      name: "Weitere Möglichkeiten",
    });
    await userEvent.click(menuPart);
    const menu = await screen.findByRole("menu", {
      name: "Weitere Möglichkeiten",
    });
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Neuer Chargiertermin" }),
    );
    await expect(args.groups[0]?.[0]?.onAction).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    // Opens again for the screenshot, aligned to the end of the group.
    await userEvent.click(menuPart);
    const reopened = await screen.findByRole("menu");
    const groupEnd = canvas
      .getAllByRole("group", { name: "Neue Veranstaltung" })[0]
      ?.getBoundingClientRect().right;
    const menuEnd = reopened
      .closest("[data-placement]")
      ?.getBoundingClientRect().right;
    await expect(Math.abs((menuEnd ?? 0) - (groupEnd ?? 0))).toBeLessThan(1);
  },
};
