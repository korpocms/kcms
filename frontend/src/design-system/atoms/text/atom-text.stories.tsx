import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomText } from "./atom-text.tsx";
import { narrow, onPrimary } from "./atom-text.stories.css.ts";

const meta = {
  title: "Atoms/Text",
  component: AtomText,
  args: {
    text: "Stiftungsfest der Aktivitas",
    font: "body",
  },
} satisfies Meta<typeof AtomText>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Every story renders the text once per theme.
 */
async function expectInBothThemes(
  canvas: { getAllByText(text: string): HTMLElement[] },
  text: string,
): Promise<void> {
  const elements = canvas.getAllByText(text);
  await expect(elements).toHaveLength(2);
  for (const element of elements) {
    await expect(element).toBeVisible();
  }
}

export const Display: Story = {
  args: { font: "display", text: "Willkommen" },
  play: async ({ canvas }) => expectInBothThemes(canvas, "Willkommen"),
};

export const Heading: Story = {
  args: { font: "heading", text: "Mitglieder" },
  play: async ({ canvas }) => expectInBothThemes(canvas, "Mitglieder"),
};

export const Title: Story = {
  args: { font: "title", text: "Mitgliederverwaltung" },
  play: async ({ canvas }) =>
    expectInBothThemes(canvas, "Mitgliederverwaltung"),
};

export const Body: Story = {
  args: { font: "body" },
  play: async ({ canvas }) =>
    expectInBothThemes(canvas, "Stiftungsfest der Aktivitas"),
};

export const BodySmall: Story = {
  args: { font: "body-small", text: "Zuletzt geändert vor 3 Tagen" },
  play: async ({ canvas }) =>
    expectInBothThemes(canvas, "Zuletzt geändert vor 3 Tagen"),
};

export const Label: Story = {
  args: { font: "label", text: "E-Mail-Adresse" },
  play: async ({ canvas }) => expectInBothThemes(canvas, "E-Mail-Adresse"),
};

export const Eyebrow: Story = {
  args: { font: "eyebrow", text: "Semesterprogramm" },
  play: async ({ canvas }) => expectInBothThemes(canvas, "Semesterprogramm"),
};

export const Code: Story = {
  args: { font: "code", text: "9f3c2a71-4b8e-4d2a-a6f0-1c5e7b2d9a40" },
  play: async ({ canvas }) => {
    const elements = canvas.getAllByText(
      "9f3c2a71-4b8e-4d2a-a6f0-1c5e7b2d9a40",
    );
    await expect(elements).toHaveLength(2);
    for (const element of elements) {
      await expect(getComputedStyle(element).fontFamily).toContain("monospace");
    }
  },
};

export const ColorDefault: Story = {
  args: { color: "default" },
};

export const ColorMuted: Story = {
  args: { color: "muted" },
};

export const ColorFaint: Story = {
  args: { color: "faint" },
};

export const ColorPrimary: Story = {
  args: { color: "primary" },
};

export const ColorDanger: Story = {
  args: { color: "danger", text: "Der Beitrag ist überfällig." },
  play: async ({ canvas }) =>
    expectInBothThemes(canvas, "Der Beitrag ist überfällig."),
};

/** The text takes the colour its surroundings set. */
export const ColorInherit: Story = {
  args: { color: "inherit" },
  decorators: [
    (Story) => (
      <div className={onPrimary}>
        <Story />
      </div>
    ),
  ],
};

export const ElementParagraph: Story = {
  args: { element: "p" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("p")).toHaveLength(2);
  },
};

export const ElementSpan: Story = {
  args: { element: "span" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("span")).toHaveLength(2);
  },
};

export const ElementHeading1: Story = {
  args: { element: "h1", font: "display", text: "Willkommen" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Willkommen" }),
    ).toHaveLength(2);
  },
};

export const ElementHeading2: Story = {
  args: { element: "h2", font: "title", text: "Termine" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 2, name: "Termine" }),
    ).toHaveLength(2);
  },
};

export const ElementHeading3: Story = {
  args: { element: "h3", font: "title", text: "Kneipe" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 3, name: "Kneipe" }),
    ).toHaveLength(2);
  },
};

export const ElementHeading4: Story = {
  args: { element: "h4", font: "label", text: "Anschrift" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 4, name: "Anschrift" }),
    ).toHaveLength(2);
  },
};

export const Struck: Story = {
  args: { isStruck: true },
  play: async ({ canvas }) => {
    for (const element of canvas.getAllByText("Stiftungsfest der Aktivitas")) {
      await expect(element).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

const longName =
  "Akademische Verbindung Stiftungsfest der Aktivitas zu Musterstadt";

export const Truncated: Story = {
  args: { isTruncated: true, text: longName },
  // A narrow container leaves the long name too little room.
  decorators: [
    (Story) => (
      <div className={narrow}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    for (const element of canvas.getAllByText(longName)) {
      await expect(element).toHaveStyle({
        whiteSpace: "nowrap",
        textOverflow: "ellipsis",
      });
      await expect(element.scrollWidth).toBeGreaterThan(element.clientWidth);
    }
  },
};

const verse = "Grün und Schwarz und Weiß\nauf Silbergrund getragen";

export const KeepsLineBreaks: Story = {
  args: { keepsLineBreaks: true, text: verse, element: "p" },
  play: async ({ canvasElement }) => {
    const elements = canvasElement.querySelectorAll("p");
    await expect(elements).toHaveLength(2);
    for (const element of elements) {
      await expect(element).toHaveStyle({ whiteSpace: "pre-line" });
    }
  },
};
