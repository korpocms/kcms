import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgTitleLeading } from "./org-title-leading.tsx";

const meta = {
  title: "Organisms/TitleLeading",
  component: OrgTitleLeading,
  args: {
    leading: { kind: "date", day: "16", month: "Jan." },
    size: "page",
  },
} satisfies Meta<typeof OrgTitleLeading>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The date of an event beside the heading of its page. */
export const DateOnPage: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("16")).toHaveLength(2);
  },
};

export const DateInPanel: Story = {
  args: { size: "panel" },
};

/** The glyph of a folder beside the title of its panel. */
export const GlyphInPanel: Story = {
  args: { leading: { kind: "glyph", glyph: glyphs.folder }, size: "panel" },
};

export const GlyphOnPage: Story = {
  args: { leading: { kind: "glyph", glyph: glyphs.folder } },
};
