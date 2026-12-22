import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactElement, useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { OrgEndlessScroll } from "./org-endless-scroll.tsx";

const section = (index: number) => ({
  key: `m-${index}`,
  content: <AtomText text={`Monat ${index}`} font="title" element="h2" />,
});

const meta = {
  title: "Organisms/EndlessScroll",
  component: OrgEndlessScroll,
  args: {
    sections: [section(1), section(2), section(3)],
    onReachStart: fn(),
    onReachEnd: fn(),
  },
} satisfies Meta<typeof OrgEndlessScroll>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NearBothEnds: Story = {
  play: async ({ args }) => {
    await waitFor(() => expect(args.onReachStart).toHaveBeenCalled());
    await waitFor(() => expect(args.onReachEnd).toHaveBeenCalled());
  },
};

/** Adds a section at each end until five are shown. */
function Growing(): ReactElement {
  const [range, setRange] = useState({ first: 2, last: 2 });
  const sections = [];
  for (let index = range.first; index <= range.last; index++) {
    sections.push(section(index));
  }
  return (
    <OrgEndlessScroll
      sections={sections}
      onReachStart={
        range.first > 0
          ? () => setRange({ ...range, first: range.first - 1 })
          : undefined
      }
      onReachEnd={
        range.last < 4
          ? () => setRange({ ...range, last: range.last + 1 })
          : undefined
      }
      scrollTo={{ key: "m-2", count: 1 }}
    />
  );
}

export const Growing5: Story = {
  render: () => <Growing />,
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(canvas.getAllByRole("heading", { level: 2 })).toHaveLength(10),
    );
  },
};
