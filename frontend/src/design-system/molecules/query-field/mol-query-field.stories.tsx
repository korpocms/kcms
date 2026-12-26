import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolQueryField } from "./mol-query-field.tsx";

const meta = {
  title: "Molecules/QueryField",
  component: MolQueryField,
  args: {
    label: "Dateien durchsuchen",
    query: "",
    onQueryChange: fn(),
    marks: [],
  },
} satisfies Meta<typeof MolQueryField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("searchbox", {
      name: "Dateien durchsuchen",
    });
    await userEvent.type(input, "P");
    await expect(args.onQueryChange).toHaveBeenCalledWith("P");
    input.blur();
  },
};

export const WithPlaceholder: Story = {
  args: { placeholder: "z. B. Protokoll format:pdf" },
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("searchbox", {
      name: "Dateien durchsuchen",
    });
    await expect(input).toHaveAttribute(
      "placeholder",
      "z. B. Protokoll format:pdf",
    );
  },
};

export const WithKeywords: Story = {
  args: {
    query: "Protokoll von:Weber format:pdf",
    marks: [
      { start: 10, end: 14, kind: "keyword" },
      { start: 14, end: 19, kind: "value" },
      { start: 20, end: 27, kind: "keyword" },
      { start: 27, end: 30, kind: "value" },
    ],
  },
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("searchbox", {
      name: "Dateien durchsuchen",
    });
    await expect(input).toHaveValue("Protokoll von:Weber format:pdf");
    await userEvent.click(input);
    await userEvent.keyboard("{Escape}");
    await expect(args.onQueryChange).toHaveBeenCalledWith("");
    input.blur();
  },
};

// A keyword the list cannot use, with a link to the search over
// everything.
export const WithHint: Story = {
  args: {
    query: "Protokoll typ:mitglied",
    marks: [{ start: 10, end: 22, kind: "problem" }],
    hint: {
      text: "Nur hier nicht möglich – in der globalen Suche öffnen",
      href: "#suche",
    },
  },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", {
      name: "Nur hier nicht möglich – in der globalen Suche öffnen",
    })) {
      await expect(link).toHaveAttribute("href", "#suche");
    }
  },
};
