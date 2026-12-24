import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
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

// The open folder limits the search; its button or Backspace at the
// start of the empty query removes it.
export const WithFixedChip: Story = {
  args: {
    fixedChip: {
      label: "Protokolle",
      removeLabel: "Ordner Protokolle entfernen",
      onRemove: fn(),
    },
  },
  render: function Render(args) {
    const [query, setQuery] = useState(args.query);
    return (
      <MolQueryField
        {...args}
        query={query}
        onQueryChange={(next) => {
          setQuery(next);
          args.onQueryChange(next);
        }}
      />
    );
  },
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", {
      name: "Ordner Protokolle entfernen",
    });
    await userEvent.click(remove);
    await expect(args.fixedChip?.onRemove).toHaveBeenCalledTimes(1);
    // The button only removes the chip; it does not clear the query.
    await expect(args.onQueryChange).not.toHaveBeenCalled();
    const [input] = canvas.getAllByRole("searchbox", {
      name: "Dateien durchsuchen",
    });
    await userEvent.type(input, "ab");
    await userEvent.keyboard("{Backspace}{Backspace}");
    await expect(args.fixedChip?.onRemove).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Backspace}");
    await expect(args.fixedChip?.onRemove).toHaveBeenCalledTimes(2);
    input.blur();
  },
};
