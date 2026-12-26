import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomButton } from "./atom-button.tsx";

const meta = {
  title: "Atoms/Button",
  component: AtomButton,
  args: {
    label: "Speichern",
    onPress: fn(),
  },
} satisfies Meta<typeof AtomButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: { appearance: "primary" },
};

export const Secondary: Story = {
  args: { appearance: "secondary", label: "Entwurf speichern" },
};

export const Quiet: Story = {
  args: { appearance: "quiet", label: "Abbrechen" },
};

export const Danger: Story = {
  args: { appearance: "danger", label: "Löschen" },
};

export const Enabled: Story = {
  args: { state: "enabled" },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(button);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
  },
};

export const KeyboardFocus: Story = {
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(" ");
    await expect(args.onPress).toHaveBeenCalledTimes(2);
    // The focus stays on the button, so the screenshot shows the ring.
    await expect(button).toHaveAttribute("data-focus-visible", "true");
  },
};

export const Disabled: Story = {
  args: { state: "disabled" },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Speichern" });
    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onPress).not.toHaveBeenCalled();
  },
};

export const DisabledSecondary: Story = {
  args: { state: "disabled", appearance: "secondary" },
};

export const DisabledQuiet: Story = {
  args: { state: "disabled", appearance: "quiet" },
};

export const DisabledDanger: Story = {
  args: { state: "disabled", appearance: "danger", label: "Löschen" },
};

export const Pending: Story = {
  args: { state: "pending" },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Speichern" });
    await expect(button).toHaveAttribute("data-pending", "true");
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button);
    button.focus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onPress).not.toHaveBeenCalled();
    button.blur();
  },
};

export const PendingSecondary: Story = {
  args: {
    state: "pending",
    appearance: "secondary",
    label: "Entwurf speichern",
  },
};

export const PendingQuiet: Story = {
  args: { state: "pending", appearance: "quiet", label: "Abbrechen" },
};

export const PendingDanger: Story = {
  args: { state: "pending", appearance: "danger", label: "Löschen" },
};

export const TypeSubmit: Story = {
  args: { type: "submit" },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", { name: "Speichern" })) {
      await expect(button).toHaveAttribute("type", "submit");
    }
  },
};

/** A button that shows only a glyph; its label names it. */
export const GlyphOnly: Story = {
  args: {
    label: "Folgejahr",
    appearance: "quiet",
    glyph: glyphs.chevronRight,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Folgejahr" })[0],
    ).toBeVisible();
  },
};

/** A glyph button that switches a panel on, while it is on. */
export const Selected: Story = {
  args: {
    label: "Infos zum Foto",
    appearance: "quiet",
    glyph: glyphs.inspector,
    isSelected: true,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Infos zum Foto" })[0],
    ).toHaveAttribute("aria-pressed", "true");
  },
};
