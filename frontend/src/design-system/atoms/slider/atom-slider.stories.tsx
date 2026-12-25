import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { AtomSlider } from "./atom-slider.tsx";

const onChange = fn();

const meta = {
  title: "Atoms/Slider",
  component: AtomSlider,
  parameters: { screenshot: { widths: [390] } },
  args: { label: "Zoom", value: 2, min: 1, max: 5, step: 1, onChange },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <AtomSlider
        {...args}
        value={value}
        onChange={(next) => {
          setValue(next);
          args.onChange(next);
        }}
      />
    );
  },
} satisfies Meta<typeof AtomSlider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    // The story shows the slider in the light and the dark theme.
    const slider = within(canvasElement).getAllByRole("slider", {
      name: "Zoom",
    })[0] as HTMLElement;
    slider.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(onChange).toHaveBeenLastCalledWith(3);
    await userEvent.keyboard("{End}");
    await expect(onChange).toHaveBeenLastCalledWith(5);
  },
};
