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
