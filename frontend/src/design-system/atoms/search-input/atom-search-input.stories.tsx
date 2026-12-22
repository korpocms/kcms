import type { Meta, StoryObj } from "@storybook/react-vite";
import { SearchField } from "react-aria-components";
import { expect, userEvent } from "storybook/test";
import { AtomSearchInput } from "./atom-search-input.tsx";

/**
 * The input takes its label from a search field, so the stories place it
 * in one with an accessible name.
 */
const meta = {
  title: "Atoms/SearchInput",
  component: AtomSearchInput,
} satisfies Meta<typeof AtomSearchInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  render: () => (
    <SearchField aria-label="Suchen">
      <AtomSearchInput />
    </SearchField>
  ),
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("searchbox", { name: "Suchen" });
    await userEvent.type(input, "Kneipe");
    await expect(input).toHaveValue("Kneipe");
    await userEvent.keyboard("{Escape}");
    await expect(input).toHaveValue("");
    input.blur();
  },
};

export const Filled: Story = {
  render: () => (
    <SearchField aria-label="Suchen" defaultValue="Kneipe">
      <AtomSearchInput />
    </SearchField>
  ),
};
