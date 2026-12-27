import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomButton } from "../button/atom-button.tsx";
import { AtomText } from "../text/atom-text.tsx";
import { AtomPanel } from "./atom-panel.tsx";

const meta = {
  title: "Atoms/Panel",
  component: AtomPanel,
  args: {
    title: "Weihnachtskneipe",
    onClose: fn(),
    children: <AtomText text="Kneipe mit Gästen im Kneipsaal." font="body" />,
    footer: <AtomButton label="Bearbeiten" appearance="secondary" />,
  },
} satisfies Meta<typeof AtomPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    // The preview renders the story once per theme, so two panels share
    // the title; in the app only one panel shows at a time.
    a11y: {
      config: { rules: [{ id: "landmark-unique", enabled: false }] },
    },
  },
  play: async ({ canvas, args }) => {
    // Each theme renders a panel; the one mounted last takes the focus.
    const headings = canvas.getAllByRole("heading", {
      name: "Weihnachtskneipe",
    });
    await expect(headings.at(-1)).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalled();
  },
};
