import type { Meta, StoryObj } from "@storybook/react-vite";
import { ComboBox } from "react-aria-components";
import { expect, screen, userEvent, waitFor } from "storybook/test";
import { AtomComboInput } from "./atom-combo-input.tsx";

const meta = {
  title: "Atoms/ComboInput",
  component: AtomComboInput,
  render: () => (
    <ComboBox
      aria-label="Land"
      defaultSelectedKey="Deutschland"
      defaultItems={["Deutschland", "Österreich", "Schweiz"].map((name) => ({
        id: name,
        name,
      }))}
    >
      <AtomComboInput />
    </ComboBox>
  ),
} satisfies Meta<typeof AtomComboInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

/** The chevron opens the list with the chosen option ticked. */
export const Open: Story = {
  play: async ({ canvas }) => {
    const [toggle] = canvas.getAllByRole("button");
    await userEvent.click(toggle);
    await expect(await screen.findAllByRole("option")).toHaveLength(3);
    // An open list hides the other theme copy, which axe would report.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryAllByRole("option")).toHaveLength(0),
    );
  },
};

/** Swatches lead the options with their colours; null is hatched. */
export const WithSwatches: Story = {
  render: () => (
    <ComboBox
      aria-label="Farbe"
      defaultSelectedKey="Grün"
      defaultItems={[
        { id: "Grün", name: "Grün", swatch: "#1E7B34" },
        { id: "Weiß", name: "Weiß", swatch: "#FFFFFF" },
        { id: "Mint", name: "Mint", swatch: null },
        { id: "Keine", name: "Keine" },
      ]}
    >
      <AtomComboInput />
    </ComboBox>
  ),
  play: async ({ canvas }) => {
    const [toggle] = canvas.getAllByRole("button");
    await userEvent.click(toggle);
    const options = await screen.findAllByRole("option");
    await expect(options.map((option) => option.textContent)).toEqual([
      "Grün",
      "Weiß",
      "Mint",
      "Keine",
    ]);
    await expect(options[3]?.querySelector("svg")).toBeNull();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryAllByRole("option")).toHaveLength(0),
    );
  },
};
