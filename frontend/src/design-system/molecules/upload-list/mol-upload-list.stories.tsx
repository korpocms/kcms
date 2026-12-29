import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MolUploadList } from "./mol-upload-list.tsx";

const meta = {
  title: "Molecules/UploadList",
  component: MolUploadList,
  args: { label: "Uploads", uploads: [] },
} satisfies Meta<typeof MolUploadList>;

export default meta;

type Story = StoryObj<typeof meta>;

/** One upload done, one still sending, one failed. */
export const Uploading: Story = {
  args: {
    uploads: [
      {
        id: "1",
        name: "Stammtisch_01.jpg",
        status: { kind: "done", text: "Hochgeladen" },
      },
      {
        id: "2",
        name: "Stammtisch_02.jpg",
        status: { kind: "sending", fraction: 0.4 },
      },
      {
        id: "3",
        name: "Stammtisch_03.jpg",
        status: { kind: "failed", text: "Das Foto ist zu groß." },
      },
    ],
  },
  play: async ({ canvas }) => {
    for (const bar of canvas.getAllByRole("progressbar", {
      name: "Stammtisch_02.jpg",
    })) {
      await expect(bar).toHaveAttribute("value", "0.4");
    }
  },
};

/** An upload that waits for its turn says so instead of showing a bar. */
export const Waiting: Story = {
  args: {
    uploads: [
      {
        id: "1",
        name: "Stammtisch_01.jpg",
        status: { kind: "sending", fraction: 0.4 },
      },
      {
        id: "2",
        name: "Stammtisch_02.jpg",
        status: { kind: "waiting", text: "Wartet" },
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Wartet")).not.toHaveLength(0);
    await expect(
      canvas.queryAllByRole("progressbar", { name: "Stammtisch_02.jpg" }),
    ).toHaveLength(0);
  },
};

/** Without uploads the list shows nothing but stays for announcements. */
export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("list", { name: "Uploads" }),
    ).not.toHaveLength(0);
  },
};
