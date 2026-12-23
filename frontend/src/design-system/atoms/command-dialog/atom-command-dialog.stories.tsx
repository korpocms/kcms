import type { Meta, StoryObj } from "@storybook/react-vite";
import { RouterProvider } from "react-aria-components";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AtomLink } from "../link/atom-link.tsx";
import { AtomCommandDialog } from "./atom-command-dialog.tsx";

const meta = {
  title: "Atoms/CommandDialog",
  component: AtomCommandDialog,
  // Links navigate inside the app, so a pressed link keeps the story's
  // page.
  decorators: [
    (Story) => (
      <RouterProvider navigate={fn()}>
        <Story />
      </RouterProvider>
    ),
  ],
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    label: "Suche",
    isOpen: true,
    onOpenChange: fn(),
    children: <AtomLink label="Domenik Weber" href="#ergebnis" />,
  },
} satisfies Meta<typeof AtomCommandDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Open: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // Both themes open a dialog; the one opened last holds the focus and
    // hides the other from assistive technology.
    const dialog = (await body.findAllByRole("dialog", { name: "Suche" })).at(
      -1,
    );
    if (dialog === undefined) {
      throw new Error("The dialog did not open.");
    }
    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.click(within(dialog).getByRole("link"));
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
    await userEvent.keyboard("{Escape}");
    await expect(args.onOpenChange).toHaveBeenCalledTimes(2);
  },
};
