import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MolTitleMessage } from "./mol-title-message.tsx";

const meta = {
  title: "Molecules/TitleMessage",
  component: MolTitleMessage,
  args: {
    title: "Noch keine Termine",
    message: "Sobald ein Termin angelegt ist, erscheint er hier.",
  },
} satisfies Meta<typeof MolTitleMessage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 2, name: "Noch keine Termine" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByText("Sobald ein Termin angelegt ist, erscheint er hier."),
    ).toHaveLength(2);
  },
};

export const TitleElementParagraph: Story = {
  args: { titleElement: "p" },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("heading")).toHaveLength(0);
  },
};

export const TitleElementSpan: Story = {
  args: { titleElement: "span" },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("heading")).toHaveLength(0);
  },
};

export const TitleElementHeading1: Story = {
  args: { titleElement: "h1" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("heading", { level: 1 })).toHaveLength(2);
  },
};

export const TitleElementHeading2: Story = {
  args: { titleElement: "h2" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("heading", { level: 2 })).toHaveLength(2);
  },
};

export const TitleElementHeading3: Story = {
  args: { titleElement: "h3" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("heading", { level: 3 })).toHaveLength(2);
  },
};
