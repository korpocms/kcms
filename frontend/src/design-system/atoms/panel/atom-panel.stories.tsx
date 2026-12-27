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
  play: async ({ canvas, args }) => {
    const heading = canvas.getByRole("heading", { name: "Weihnachtskneipe" });
    await expect(heading).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalled();
  },
};

export const Expanded: Story = {
  args: { isExpanded: true },
};
