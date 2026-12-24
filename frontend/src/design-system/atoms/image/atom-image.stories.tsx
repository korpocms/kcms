import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { AtomImage } from "./atom-image.tsx";
import { box } from "./atom-image.stories.css.ts";

/** A landscape picture drawn for the stories: sky, hills, and a sun. */
const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%2387a9c9'/%3E%3Ccircle cx='230' cy='60' r='28' fill='%23f2d27a'/%3E%3Cpath d='M0 150 Q75 100 150 150 T300 140 V200 H0Z' fill='%235d8a5b'/%3E%3C/svg%3E";

const onPress = fn();

/** A square box, as a tile of a grid gives the picture. */
function inBox(args: Parameters<typeof AtomImage>[0]): ReactElement {
  return (
    <div className={box}>
      <AtomImage {...args} />
    </div>
  );
}

const meta = {
  title: "Atoms/Image",
  component: AtomImage,
  args: { src: PICTURE, alt: "Hügel unter blauem Himmel" },
  render: inBox,
} satisfies Meta<typeof AtomImage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Cover: Story = {
  args: { fit: "cover" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("img", { name: "Hügel unter blauem Himmel" }),
    ).toHaveLength(2);
  },
};

export const Contain: Story = {
  args: { fit: "contain" },
};

/** A picture that opens something, named by alt. */
export const Pressable: Story = {
  args: { alt: "Foto 3 von 24 groß ansehen", onPress },
  play: async ({ canvas }) => {
    const [opens] = canvas.getAllByRole("button", {
      name: "Foto 3 von 24 groß ansehen",
    });
    await userEvent.click(opens);
    await expect(onPress).toHaveBeenCalled();
  },
};
