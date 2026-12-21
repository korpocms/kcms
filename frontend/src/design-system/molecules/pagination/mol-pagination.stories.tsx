import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { MolPagination } from "./mol-pagination.tsx";

const meta = {
  title: "Molecules/Pagination",
  component: MolPagination,
  args: {
    label: "Seiten",
    summary: "Seite 2 von 5",
    page: 2,
    pageCount: 5,
    previousLabel: "Zurück",
    nextLabel: "Weiter",
    onPageChange: fn(),
  },
} satisfies Meta<typeof MolPagination>;

export default meta;

type Story = StoryObj<typeof meta>;

export const MiddlePage: Story = {
  render: function Render(args) {
    const [page, setPage] = useState(args.page);
    return (
      <MolPagination
        {...args}
        page={page}
        summary={`Seite ${page} von ${args.pageCount}`}
        onPageChange={setPage}
      />
    );
  },
  play: async ({ canvas }) => {
    const [next] = canvas.getAllByRole("button", { name: "Weiter" });
    await userEvent.click(next);
    await expect(canvas.getAllByText("Seite 3 von 5")).not.toHaveLength(0);
  },
};

export const FirstPage: Story = {
  args: { page: 1, summary: "Seite 1 von 5" },
  play: async ({ canvas }) => {
    for (const previous of canvas.getAllByRole("button", { name: "Zurück" })) {
      await expect(previous).toBeDisabled();
    }
  },
};

export const LastPage: Story = {
  args: { page: 5, summary: "Seite 5 von 5" },
  play: async ({ canvas }) => {
    for (const next of canvas.getAllByRole("button", { name: "Weiter" })) {
      await expect(next).toBeDisabled();
    }
  },
};
