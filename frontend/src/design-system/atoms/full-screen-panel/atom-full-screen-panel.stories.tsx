import type { Meta, StoryObj } from "@storybook/react-vite";
import { RouterProvider } from "react-aria-components";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AtomButton } from "../button/atom-button.tsx";
import { AtomLink } from "../link/atom-link.tsx";
import { AtomText } from "../text/atom-text.tsx";
import { AtomFullScreenPanel } from "./atom-full-screen-panel.tsx";

const meta = {
  title: "Atoms/FullScreenPanel",
  component: AtomFullScreenPanel,
  args: {
    label: "Menü",
    closeLabel: "Menü schließen",
    isOpen: false,
    onOpenChange: fn(),
    header: <AtomText text="KCMS" font="title" />,
    children: (
      <>
        <AtomLink
          label="Übersicht"
          href="#uebersicht"
          appearance="navigation"
          isCurrent
        />
        <AtomLink
          label="Mitglieder"
          href="#mitglieder"
          appearance="navigation"
        />
        <AtomLink label="Termine" href="#termine" appearance="navigation" />
      </>
    ),
    footer: <AtomButton label="Abmelden" appearance="quiet" />,
  },
} satisfies Meta<typeof AtomFullScreenPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Menü" });
    await userEvent.click(trigger);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
  },
};

export const WithBadge: Story = {
  args: { badgeLabel: "Menü, 3 offene Registrierungen" },
  play: async ({ canvas }) => {
    for (const trigger of canvas.getAllByRole("button", {
      name: "Menü, 3 offene Registrierungen",
    })) {
      await expect(trigger).toBeVisible();
    }
  },
};

export const Open: Story = {
  args: { isOpen: true },
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390] },
  },
  // Links navigate inside the app, so a pressed link keeps the story's
  // page.
  decorators: [
    (Story) => (
      <RouterProvider navigate={fn()}>
        <Story />
      </RouterProvider>
    ),
  ],
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // Both themes open a panel; the one opened last holds the focus and
    // hides the other from assistive technology.
    const panel = (await body.findAllByRole("dialog", { name: "Menü" })).at(-1);
    if (panel === undefined) {
      throw new Error("The panel did not open.");
    }
    // The panel fades in, so wait for the enter animation.
    await waitFor(() => expect(panel).toBeVisible());
    await waitFor(() =>
      expect(panel.contains(panel.ownerDocument.activeElement)).toBe(true),
    );
    const inPanel = within(panel);
    await userEvent.keyboard("{Escape}");
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
    await expect(args.onOpenChange).toHaveBeenCalledTimes(1);
    await userEvent.click(
      inPanel.getByRole("button", { name: "Menü schließen" }),
    );
    await expect(args.onOpenChange).toHaveBeenCalledTimes(2);
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
    await userEvent.click(inPanel.getByRole("link", { name: "Mitglieder" }));
    await expect(args.onOpenChange).toHaveBeenCalledTimes(3);
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
  },
};
