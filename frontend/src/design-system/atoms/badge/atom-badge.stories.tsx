import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomBadge } from "./atom-badge.tsx";
import type { BadgeToneRole } from "./roles/badge-tone-role.ts";

const meta = {
  title: "Atoms/Badge",
  component: AtomBadge,
  args: { label: "Aktiv" },
} satisfies Meta<typeof AtomBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Neutral: Story = {
  args: { tone: "neutral", label: "Entwurf" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Entwurf")).toHaveLength(2);
  },
};

export const Primary: Story = {
  args: { tone: "primary", label: "Neu" },
};

export const Success: Story = {
  args: { tone: "success", label: "Aktiv" },
};

export const Warning: Story = {
  args: { tone: "warning", label: "Ausstehend" },
};

export const Danger: Story = {
  args: { tone: "danger", label: "Gesperrt" },
};

/** A glyph before the label, such as for the Sichtbarkeit of a photo. */
export const WithGlyph: Story = {
  args: { tone: "neutral", label: "intern", glyph: glyphs.lock },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  },
};

/** A filled badge, such as "Du" on a person's picture. */
export const Strong: Story = {
  args: {
    tone: "primary",
    emphasis: "strong",
    label: "Du",
    glyph: glyphs.user,
  },
};

const TONES: readonly BadgeToneRole[] = [
  "neutral",
  "primary",
  "success",
  "warning",
  "danger",
];

/** Every tone in both emphases, with and without a glyph. */
export const AllStyles: Story = {
  render: () => (
    <table>
      <thead>
        <tr>
          <th>Ton</th>
          <th>soft</th>
          <th>soft, Symbol</th>
          <th>strong</th>
          <th>strong, Symbol</th>
        </tr>
      </thead>
      <tbody>
        {TONES.map((tone) => (
          <tr key={tone}>
            <th>{tone}</th>
            <td>
              <AtomBadge tone={tone} label="Beispiel" />
            </td>
            <td>
              <AtomBadge tone={tone} label="Beispiel" glyph={glyphs.user} />
            </td>
            <td>
              <AtomBadge tone={tone} emphasis="strong" label="Beispiel" />
            </td>
            <td>
              <AtomBadge
                tone={tone}
                emphasis="strong"
                label="Beispiel"
                glyph={glyphs.user}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  ),
  play: async ({ canvas }) => {
    // Five tones in four looks, in the light and the dark theme.
    await expect(canvas.getAllByText("Beispiel")).toHaveLength(40);
  },
};
