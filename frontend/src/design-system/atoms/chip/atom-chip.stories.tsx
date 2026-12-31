import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { day } from "./atom-chip.stories.css.ts";
import { AtomChip } from "./atom-chip.tsx";

const meta = {
  title: "Atoms/Chip",
  component: AtomChip,
  args: { label: "Weihnachtskneipe", meta: "20 c.t. · Kneipsaal" },
} satisfies Meta<typeof AtomChip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: { tone: "primary", href: "#kneipe" },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", {
      name: "Weihnachtskneipe 20 c.t. · Kneipsaal",
    })) {
      await expect(link).toHaveAttribute("href", "#kneipe");
    }
  },
};

export const Neutral: Story = {
  args: { tone: "neutral" },
};

export const Danger: Story = {
  args: { tone: "danger", isStruck: true },
  play: async ({ canvas }) => {
    for (const chip of canvas.getAllByText("Weihnachtskneipe")) {
      await expect(chip).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

export const Muted: Story = {
  args: { tone: "primary", isMuted: true },
};

/** The entry open in a panel is filled with the primary colour. */
export const Selected: Story = {
  args: { tone: "neutral", href: "#kneipe", isSelected: true },
};

/** An all-day entry: filled with its tone, with a calendar glyph. */
export const AllDay: Story = {
  args: { tone: "primary", isAllDay: true, label: "Stiftungsfest" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Stiftungsfest")[0]).toBeVisible();
  },
};

/** A quiet entry, such as a date elsewhere, stays behind the tinted ones. */
export const Quiet: Story = {
  args: { isQuiet: true, href: "#stiftungsfest", label: "125. Stiftungsfest" },
  render: (args) => (
    <div>
      <AtomChip label="Vortrag" meta="19:30 · Bibliothek" tone="primary" />
      <AtomChip label="Stammtisch" meta="20 s.t. · Zum Löwen" />
      <AtomChip {...args} />
      <AtomChip {...args} isMuted={true} />
      <AtomChip {...args} isMuted={true} isStruck={true} />
      <AtomChip {...args} isAllDay={true} />
      <AtomChip {...args} isSelected={true} />
    </div>
  ),
  play: async ({ canvas }) => {
    const [normal, past] = canvas.getAllByRole("link", {
      name: "125. Stiftungsfest 20 c.t. · Kneipsaal",
    });
    await expect(normal).toHaveStyle({ borderStyle: "solid" });
    await expect(past).toHaveStyle({ borderStyle: "dashed" });
  },
};

/** The tick marks an entry the user takes part in, and says so. */
export const Marked: Story = {
  args: {
    markLabel: "du chargierst mit",
    href: "#kv-vv",
    label: "KV-VV",
    meta: "ganztägig",
  },
  render: (args) => (
    <div>
      <AtomChip {...args} isQuiet={true} />
      <AtomChip {...args} isQuiet={true} isMuted={true} />
      <AtomChip {...args} isQuiet={true} isMuted={true} isStruck={true} />
      <AtomChip {...args} isQuiet={true} isAllDay={true} />
      <AtomChip {...args} isQuiet={true} isSelected={true} />
      <AtomChip {...args} tone="primary" />
      <AtomChip {...args} tone="neutral" />
      <AtomChip {...args} tone="danger" />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("img", { name: "du chargierst mit" }),
    ).toHaveLength(16);
    // The tick belongs to the name of the entry's link.
    await expect(
      canvas.getAllByRole("link", {
        name: "KV-VV ganztägig du chargierst mit",
      }),
    ).toHaveLength(14);
  },
};

/** A long word is hyphenated instead of cut, within two lines. */
export const LongWords: Story = {
  render: (args) => (
    <div className={day}>
      <AtomChip {...args} label="Fronleichnamsprozession" meta="ganztägig" />
      <AtomChip {...args} label="125. Stiftungsfest" isQuiet={true} />
      <AtomChip {...args} label="Donaudampfschifffahrtsgesellschaftskneipe" />
      <AtomChip {...args} label="Stammtisch" />
    </div>
  ),
  play: async ({ canvas }) => {
    for (const label of [
      "Fronleichnamsprozession",
      "Donaudampfschifffahrtsgesellschaftskneipe",
    ]) {
      const [title] = canvas.getAllByText(label);
      await expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
      const lineHeight = Number.parseFloat(getComputedStyle(title).lineHeight);
      await expect(title.clientHeight / lineHeight).toBeCloseTo(2, 0);
    }
  },
};
