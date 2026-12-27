import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MolBrand } from "./mol-brand.tsx";

const meta = {
  title: "Molecules/Brand",
  component: MolBrand,
  args: { name: "Corps Borussia", href: "/app/", detail: "KCMS" },
} satisfies Meta<typeof MolBrand>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Corps Borussia" }),
    ).toHaveLength(2);
    for (const letter of canvas.getAllByText("C")) {
      await expect(letter).toHaveAttribute("aria-hidden", "true");
    }
  },
};

export const WithoutDetail: Story = {
  args: { name: "KCMS", detail: undefined },
};
