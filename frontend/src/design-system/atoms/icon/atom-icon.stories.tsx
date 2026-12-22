import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomIcon } from "./atom-icon.tsx";

const meta = {
  title: "Atoms/Icon",
  component: AtomIcon,
  args: {
    glyph: glyphs.check,
  },
} satisfies Meta<typeof AtomIcon>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Decorative: Story = {
  play: async ({ canvasElement }) => {
    const icons = canvasElement.querySelectorAll("svg");
    await expect(icons).toHaveLength(2);
    for (const icon of icons) {
      await expect(icon).toHaveAttribute("aria-hidden", "true");
      await expect(icon).not.toHaveAttribute("role");
    }
  },
};

export const Labelled: Story = {
  args: { label: "Erledigt" },
  play: async ({ canvas }) => {
    const icons = canvas.getAllByRole("img", { name: "Erledigt" });
    await expect(icons).toHaveLength(2);
    for (const icon of icons) {
      await expect(icon).not.toHaveAttribute("aria-hidden");
    }
  },
};

export const Glyphs: Story = {
  render: () => (
    <div>
      <AtomIcon glyph={glyphs.check} label="Häkchen" />
      <AtomIcon glyph={glyphs.alertCircle} label="Warnung" />
      <AtomIcon glyph={glyphs.plus} label="Plus" />
      <AtomIcon glyph={glyphs.info} label="Information" />
    </div>
  ),
};

export const SizeSmall: Story = {
  args: { size: "s" },
};

export const SizeMedium: Story = {
  args: { size: "m" },
};

export const SizeLarge: Story = {
  args: { size: "l" },
};

export const ColorDefault: Story = {
  args: { color: "default" },
};

export const ColorMuted: Story = {
  args: { color: "muted" },
};

export const ColorPrimary: Story = {
  args: { color: "primary" },
};

export const ColorDanger: Story = {
  args: { color: "danger", glyph: glyphs.alertCircle },
};

export const ColorSuccess: Story = {
  args: { color: "success" },
};

export const ColorWarning: Story = {
  args: { color: "warning", glyph: glyphs.cake },
};

export const ColorInherit: Story = {
  args: { color: "inherit" },
};
