import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { SearchField } from "react-aria-components";
import { expect, fn, userEvent } from "storybook/test";
import { AtomResultOption } from "../result-option/atom-result-option.tsx";
import { AtomQueryInput, type QueryMark } from "./atom-query-input.tsx";

const QUERY = "mitlgied:Weber semester:WS2025";

// "mitlgied:" is misspelt; "semester:" is a keyword with its value.
const MARKS: readonly QueryMark[] = [
  { start: 0, end: 9, kind: "problem" },
  { start: 15, end: 24, kind: "keyword" },
  { start: 24, end: 30, kind: "value" },
];

/**
 * In a search field the input takes its label from the field; on its own,
 * as in a dialog, it needs accessibleLabel and onChange.
 */
const meta = {
  title: "Atoms/QueryInput",
  component: AtomQueryInput,
  args: { value: "", marks: [] },
} satisfies Meta<typeof AtomQueryInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const InSearchField: Story = {
  args: { appearance: "field", value: QUERY, marks: MARKS },
  render: (args) => (
    <SearchField aria-label="Mitglieder durchsuchen" defaultValue={args.value}>
      <AtomQueryInput {...args} />
    </SearchField>
  ),
  play: async ({ canvas, canvasElement }) => {
    const [input] = canvas.getAllByRole("searchbox", {
      name: "Mitglieder durchsuchen",
    });
    await expect(input).toHaveValue(QUERY);
    // The marks draw the text; the input only its caret and selection.
    const marked = [
      ...(canvasElement.querySelector("div[aria-hidden=true]")?.children ?? []),
    ].map((part) => part.textContent);
    await expect(marked).toEqual([
      "mitlgied:",
      "Weber ",
      "semester:",
      "WS2025",
    ]);
  },
};

export const Typing: Story = {
  args: { appearance: "field", accessibleLabel: "Suchen", onChange: fn() },
  render: function Render(args) {
    const [value, setValue] = useState("");
    return (
      <AtomQueryInput
        {...args}
        value={value}
        marks={
          value.startsWith("typ:")
            ? [
                { start: 0, end: 4, kind: "keyword" },
                { start: 4, end: value.length, kind: "value" },
              ]
            : []
        }
        onChange={(next) => {
          setValue(next);
          args.onChange?.(next);
        }}
      />
    );
  },
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("textbox", { name: "Suchen" });
    await userEvent.type(input, "typ:datei");
    await expect(input).toHaveValue("typ:datei");
    await expect(args.onChange).toHaveBeenLastCalledWith("typ:datei");
    input.blur();
  },
};

// The large input at the top of a dialog that controls a list of results.
export const PlainCombobox: Story = {
  args: {
    appearance: "plain",
    accessibleLabel: "Suche",
    placeholder: "Mitglieder, Semester und Dateien suchen …",
    onChange: fn(),
    onKey: fn(() => true),
    combobox: { listId: "story-results", activeId: "story-result-1" },
  },
  render: (args) => (
    <div>
      <AtomQueryInput {...args} />
      <div id="story-results" role="listbox" aria-label="Ergebnisse">
        <AtomResultOption
          id="story-result-1"
          href="#domenik"
          title="Domenik Weber"
          isActive
          onHover={() => {}}
        />
      </div>
    </div>
  ),
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("combobox", { name: "Suche" });
    await expect(input).toHaveAttribute("aria-expanded", "true");
    await expect(input).toHaveAttribute(
      "aria-activedescendant",
      "story-result-1",
    );
    input.focus();
    await userEvent.keyboard("{ArrowDown}{Shift>}{Tab}{/Shift}{Backspace}");
    await expect(args.onKey).toHaveBeenNthCalledWith(1, "ArrowDown");
    await expect(args.onKey).toHaveBeenNthCalledWith(2, "ShiftTab");
    await expect(args.onKey).toHaveBeenNthCalledWith(3, "BackspaceAtStart");
    input.blur();
  },
};
