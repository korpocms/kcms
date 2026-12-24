import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomKeyHint } from "../key-hint/atom-key-hint.tsx";
import { AtomFieldButton } from "./atom-field-button.tsx";

const meta = {
  title: "Atoms/FieldButton",
  component: AtomFieldButton,
  args: {
    label: "Suchen",
    glyph: glyphs.search,
    onPress: fn(),
    keyShortcuts: "Control+K /",
  },
} satisfies Meta<typeof AtomFieldButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Field: Story = {
  args: {
    appearance: "field",
    end: <AtomKeyHint keys="Strg K" isDecorative />,
  },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Suchen" });
    await expect(button).toHaveAttribute("aria-keyshortcuts", "Control+K /");
    await userEvent.click(button);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
  },
};

export const Icon: Story = {
  args: { appearance: "icon" },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Suchen" });
    await expect(button).not.toHaveTextContent("Suchen");
    button.focus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    button.blur();
  },
};
