import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";
import { AtomCodeBlock } from "./atom-code-block.tsx";

const CONTEXT = JSON.stringify(
  {
    route: "/api/members",
    method: "GET",
    status: 403,
    permission: "members.read",
  },
  null,
  2,
);

const LONG_CONTEXT = JSON.stringify(
  {
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    query: "search=Stiftungsfest&semester=WS%202026%2F27&page=3&sort=-date",
  },
  null,
  2,
);

const meta = {
  title: "Atoms/CodeBlock",
  component: AtomCodeBlock,
  args: {
    code: CONTEXT,
    label: "Kontext",
  },
} satisfies Meta<typeof AtomCodeBlock>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const figures = canvas.getAllByRole("figure", { name: "Kontext" });
    await expect(figures).toHaveLength(2);
    for (const figure of figures) {
      // Spaces and line breaks are kept exactly.
      await expect(figure.textContent).toBe(CONTEXT);
    }
  },
};

/**
 * Lines longer than the container scroll sideways; keyboard users reach
 * the block with the tab key and scroll it from there. The screenshot
 * shows the focus ring in the light theme.
 */
export const LongLines: Story = {
  args: { code: LONG_CONTEXT },
  play: async ({ canvas }) => {
    const [figure] = canvas.getAllByRole("figure", { name: "Kontext" });
    await expect(figure.scrollWidth).toBeGreaterThan(figure.clientWidth);
    await userEvent.tab();
    await expect(figure).toHaveFocus();
  },
};
