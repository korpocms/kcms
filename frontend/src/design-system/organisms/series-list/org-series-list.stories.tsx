import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { OrgSeriesList } from "./org-series-list.tsx";

const meta = {
  title: "Organisms/SeriesList",
  component: OrgSeriesList,
  args: {
    label: "Operationen",
    shape: "area",
    onSelect: fn(),
    items: [
      { id: "search", label: "Suche", value: "1.204", color: "series1" },
      { id: "list", label: "Mitgliederliste", value: "860", color: "series2" },
      { id: "detail", label: "Detailansicht", value: "412", color: "series3" },
      { id: "save", label: "Speichern", value: "96", color: "series4" },
      { id: "upload", label: "Hochladen", value: "31", color: "series5" },
      { id: "other", label: "Andere", value: "77", color: "other" },
    ],
  },
} satisfies Meta<typeof OrgSeriesList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Areas: Story = {
  play: async ({ args, canvas }) => {
    const [first] = canvas.getAllByRole("button", { name: /^Speichern/ });
    if (first === undefined) {
      throw new Error("The series Speichern is missing.");
    }
    first.focus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelect).toHaveBeenCalledWith("save");
  },
};

export const Lines: Story = {
  args: { shape: "line", selectedId: "list" },
  play: async ({ canvas }) => {
    for (const selected of canvas.getAllByRole("button", {
      name: /^Mitgliederliste/,
    })) {
      await expect(selected).toHaveAttribute("aria-current", "true");
    }
  },
};

// The pointer on a series tells the caller, which highlights it in the
// chart; the keyboard focus does the same and leaves the series tinted.
export const Hovered: Story = {
  args: { onHoverChange: fn() },
  play: async ({ args, canvas }) => {
    const [list] = canvas.getAllByRole("button", { name: /^Mitgliederliste/ });
    if (list === undefined) {
      throw new Error("The series Mitgliederliste is missing.");
    }
    await userEvent.hover(list);
    await expect(args.onHoverChange).toHaveBeenLastCalledWith("list");
    await userEvent.unhover(list);
    await expect(args.onHoverChange).toHaveBeenLastCalledWith(null);
    await userEvent.tab();
    await expect(args.onHoverChange).toHaveBeenLastCalledWith("search");
  },
};
