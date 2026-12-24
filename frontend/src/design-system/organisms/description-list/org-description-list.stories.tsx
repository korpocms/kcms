import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomCodeBlock } from "../../atoms/code-block/atom-code-block.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolCopyButton } from "../../molecules/copy-button/mol-copy-button.tsx";
import { OrgDescriptionList } from "./org-description-list.tsx";

const CONTEXT = JSON.stringify(
  {
    route: "/api/members",
    method: "GET",
    status: 403,
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  },
  null,
  2,
);

const meta = {
  title: "Organisms/DescriptionList",
  component: OrgDescriptionList,
  args: {
    rows: [
      {
        label: "Ort",
        value: <AtomText text="Haus der Aktivitas" font="body" />,
      },
      { label: "Beginn", value: <AtomText text="20 Uhr c. t." font="body" /> },
    ],
  },
} satisfies Meta<typeof OrgDescriptionList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("dt")).toHaveLength(4);
    await expect(canvasElement.querySelectorAll("dd")).toHaveLength(4);
  },
};

/**
 * Values of any kind, as in the details of a log entry: an identifier in
 * the monospace font, a date, and a code block with its copy button below
 * it, given as a fragment. Shown
 * at a phone's width, where terms stand above their values, and at a
 * desktop's width, where they stand beside them.
 */
export const ElementValues: Story = {
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    rows: [
      {
        label: "Korrelations-ID",
        value: (
          <AtomText text="9f3c2a71-4b8e-4d2a-a6f0-1c5e7b2d9a40" font="code" />
        ),
      },
      {
        label: "Gelöscht ab",
        value: <AtomText text="22. März 2027" font="body" />,
      },
      {
        label: "Kontext",
        value: (
          <>
            <AtomCodeBlock code={CONTEXT} label="Kontext" />
            <MolCopyButton
              text={CONTEXT}
              copyLabel="JSON kopieren"
              copiedLabel="Kopiert"
              failedLabel="Kopieren nicht möglich"
            />
          </>
        ),
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("figure", { name: "Kontext" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("button", { name: "JSON kopieren" }),
    ).toHaveLength(2);
  },
};
