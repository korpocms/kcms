import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomSuggestionOption } from "./atom-suggestion-option.tsx";

const meta = {
  title: "Atoms/SuggestionOption",
  component: AtomSuggestionOption,
  decorators: [
    (Story) => (
      <div role="listbox" aria-label="Vorschläge">
        <Story />
      </div>
    ),
  ],
  args: {
    id: "semester-ws26",
    label: "WS 2026/27",
    detail: "Semester",
    glyph: glyphs.calendar,
    isActive: false,
    onHover: fn(),
    onPress: fn(),
  },
} satisfies Meta<typeof AtomSuggestionOption>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A press calls onPress. */
export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [option] = canvas.getAllByRole("option", { name: /WS 2026\/27/ });
    await userEvent.click(option as HTMLElement);
    await expect(args.onPress).toHaveBeenCalled();
  },
};

/** The option Enter would press, set apart. */
export const Active: Story = { args: { isActive: true } };
