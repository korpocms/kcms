import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { MolTextField } from "../text-field/mol-text-field.tsx";
import { MolSearchTrigger } from "./mol-search-trigger.tsx";

/**
 * Whether the tests run on macOS, where the shortcut takes Command
 * instead of Ctrl. The screenshots are taken on Linux.
 */
const IS_APPLE = /mac|iphone|ipad|ipod/i.test(
  (
    navigator as Navigator & {
      readonly userAgentData?: { readonly platform: string };
    }
  ).userAgentData?.platform ?? navigator.platform,
);
const SHORTCUT = IS_APPLE ? "{Meta>}k{/Meta}" : "{Control>}k{/Control}";
const KEY_SHORTCUTS = IS_APPLE ? "Meta+K /" : "Control+K /";

/**
 * The field turns into an icon button on a phone, so the stories are
 * captured at both widths.
 */
const meta = {
  title: "Molecules/SearchTrigger",
  component: MolSearchTrigger,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    label: "Suchen",
    shortcutLabel: { apple: "⌘K", other: "Strg K" },
    onPress: fn(),
  },
} satisfies Meta<typeof MolSearchTrigger>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Field: Story = {
  args: { appearance: "field" },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Suchen" });
    await expect(button).toHaveAttribute("aria-keyshortcuts", KEY_SHORTCUTS);
    await userEvent.click(button);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    button.blur();
  },
};

export const Icon: Story = {
  args: { appearance: "icon" },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Suchen" });
    await userEvent.click(button);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    button.blur();
  },
};

// The story renders the trigger twice, once per theme; a shortcut still
// opens the search once.
export const Shortcuts: Story = {
  args: { appearance: "field" },
  play: async ({ args, canvas }) => {
    await userEvent.keyboard(SHORTCUT);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("/");
    await expect(args.onPress).toHaveBeenCalledTimes(2);
    // In a text field "/" is typed, not taken as the shortcut.
    const [field] = canvas.getAllByRole("textbox", { name: "Notiz" });
    await userEvent.type(field, "a/b");
    await expect(field).toHaveValue("a/b");
    await expect(args.onPress).toHaveBeenCalledTimes(2);
    // The shortcut with Ctrl or Command works from a text field too.
    await userEvent.keyboard(SHORTCUT);
    await expect(args.onPress).toHaveBeenCalledTimes(3);
    field.blur();
  },
  render: function Render(args) {
    const [note, setNote] = useState("");
    return (
      <>
        <MolSearchTrigger {...args} />
        <MolTextField label="Notiz" value={note} onChange={setNote} />
      </>
    );
  },
};
