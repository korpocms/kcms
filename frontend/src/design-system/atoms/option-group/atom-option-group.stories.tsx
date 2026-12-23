import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { AtomResultOption } from "../result-option/atom-result-option.tsx";
import { AtomOptionGroup } from "./atom-option-group.tsx";

/**
 * A group belongs in a list box, so the stories place it in one.
 */
const meta = {
  title: "Atoms/OptionGroup",
  component: AtomOptionGroup,
  args: {
    title: "Mitglieder",
    count: 1234,
    children: (
      <>
        <AtomResultOption
          id="hans"
          href="#hans"
          title="Hans Weber"
          details={["Alter Herr"]}
          isActive={false}
          onHover={fn()}
        />
        <AtomResultOption
          id="karl"
          href="#karl"
          title="Karl Weber"
          details={["Alter Herr", "verstorben 2011"]}
          isActive={false}
          onHover={fn()}
        />
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div role="listbox" aria-label="Ergebnisse">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AtomOptionGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithCount: Story = {
  play: async ({ canvas }) => {
    // The count is formatted for the locale of the story, German.
    for (const group of canvas.getAllByRole("group", {
      name: "Mitglieder 1.234",
    })) {
      await expect(group).toBeVisible();
    }
  },
};

export const WithoutCount: Story = {
  args: { count: undefined },
};
