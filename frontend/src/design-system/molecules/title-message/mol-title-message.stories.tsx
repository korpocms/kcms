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

export const TitleElementHeading4: Story = {
  args: { titleElement: "h4" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("heading", { level: 4 })).toHaveLength(2);
  },
};

export const WithBadges: Story = {
  args: {
    title: "Max Muster",
    message: "max@verein.example",
    badges: [
      { label: "Administrator", tone: "primary" },
      { label: "Gesperrt", tone: "danger" },
      { label: "Neu", tone: "neutral" },
      { label: "Aktiv", tone: "success" },
      { label: "Offen", tone: "warning" },
    ],
  },
  play: async ({ canvas }) => {
    const [heading] = canvas.getAllByRole("heading", { name: "Max Muster" });
    await expect(heading).not.toHaveTextContent("Gesperrt");
    await expect(canvas.getAllByText("Gesperrt")).toHaveLength(2);
  },
};

export const TitleStruck: Story = {
  args: { isTitleStruck: true },
  play: async ({ canvas }) => {
    for (const title of canvas.getAllByRole("heading", {
      name: "Noch keine Termine",
    })) {
      await expect(title).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};
