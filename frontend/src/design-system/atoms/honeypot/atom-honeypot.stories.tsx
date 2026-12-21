import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { TextField } from "react-aria-components";
import { AtomInput } from "../input/atom-input.tsx";
import { AtomHoneypot } from "./atom-honeypot.tsx";

/**
 * The honeypot shows nothing, so the stories place it after a visible
 * field: the screenshot proves that it takes no room.
 */
const meta = {
  title: "Atoms/Honeypot",
  component: AtomHoneypot,
  args: {
    label: "Website",
    value: "",
    onChange: fn(),
  },
  render: (args) => (
    <>
      <TextField aria-label="Vorname" defaultValue="Ben">
        <AtomInput />
      </TextField>
      <AtomHoneypot {...args} />
    </>
  ),
} satisfies Meta<typeof AtomHoneypot>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvasElement }) => {
    for (const input of canvasElement.querySelectorAll("input[name=website]")) {
      await expect(input).toHaveAttribute("tabindex", "-1");
      await expect(input).toHaveAttribute("autocomplete", "off");
      await expect(input.closest("[aria-hidden]")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
    }
  },
};
