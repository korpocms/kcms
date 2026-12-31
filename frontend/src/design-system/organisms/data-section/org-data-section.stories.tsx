import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { narrow, wide } from "./org-data-section.stories.css.ts";
import { OrgDataSection } from "./org-data-section.tsx";

const meta = {
  title: "Organisms/DataSection",
  component: OrgDataSection,
  args: {
    title: "Kartellverband",
    rows: [{ label: "KV-Nummer", value: "A123" }],
    links: [
      {
        label: "Profil im KV-Intern",
        href: "https://kv-intern.example/bundesbrueder/A123",
      },
    ],
  },
} satisfies Meta<typeof OrgDataSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    const [link] = canvas.getAllByRole("link", { name: "Profil im KV-Intern" });
    await expect(link).toHaveAttribute(
      "href",
      "https://kv-intern.example/bundesbrueder/A123",
    );
  },
};

export const Editable: Story = {
  args: {
    title: "Stammdaten",
    rows: [
      { label: "Vorname", value: "Max" },
      { label: "Nachname", value: "Muster" },
    ],
    links: [],
    action: { label: "Bearbeiten", onPress: fn() },
  },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(button);
    await expect(args.action?.onPress).toHaveBeenCalledTimes(1);
  },
};

export const LinkInNewTab: Story = {
  args: {
    links: [
      {
        label: "In neuem Tab öffnen",
        href: "#seite",
        opensInNewTab: true,
      },
    ],
  },
  play: async ({ canvas }) => {
    const [link] = canvas.getAllByRole("link", { name: "In neuem Tab öffnen" });
    await expect(link).toHaveAttribute("target", "_blank");
  },
};

/** Values that are links, such as an e-mail address or related records. */
export const LinkValues: Story = {
  args: {
    title: "Geschichte",
    rows: [
      { label: "Gegründet", value: "06.12.1853" },
      {
        label: "E-Mail",
        value: [
          {
            label: "senior@verein.example",
            href: "mailto:senior@verein.example",
          },
        ],
      },
      {
        label: "Töchter",
        value: [
          { label: "Hasso-Borussia · Marburg", href: "#hasso-borussia" },
          { label: "Rheno-Palatia · Köln", href: "#rheno-palatia" },
        ],
      },
    ],
    links: [],
  },
  play: async ({ canvas }) => {
    const [mail] = canvas.getAllByRole("link", {
      name: "senior@verein.example",
    });
    await expect(mail).toHaveAttribute("href", "mailto:senior@verein.example");
    await expect(
      canvas.getAllByRole("link", { name: "Rheno-Palatia · Köln" })[0],
    ).toBeVisible();
  },
};

/** A record with its band, one without colours, and one still loading. */
export const RecordValues: Story = {
  args: {
    title: "Chargiertermin",
    rows: [
      {
        label: "Gastgeber",
        value: {
          name: "KStV Rheno-Palatia Köln",
          href: "#rheno-palatia",
          mark: {
            kind: "band",
            segments: [
              { units: 9, colour: "#1f4e9c" },
              { units: 9, colour: "#ffffff" },
              { units: 9, colour: "#d4a017" },
            ],
            label: "Blau-Weiß-Gold",
          },
        },
      },
      {
        label: "Ohne Farben",
        value: {
          name: "Ortszirkel Kleeblatt Bonn",
          href: "#kleeblatt",
          mark: { kind: "glyph", glyph: glyphs.handshake },
        },
      },
      {
        label: "Wird geladen",
        value: { name: "KStV Zollern Tübingen", mark: { kind: "pending" } },
      },
    ],
    links: [],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("img", { name: "Blau-Weiß-Gold" })[0],
    ).toBeVisible();
    const names = [
      canvas.getAllByRole("link", { name: "KStV Rheno-Palatia Köln" })[0],
      canvas.getAllByRole("link", { name: "Ortszirkel Kleeblatt Bonn" })[0],
      canvas.getAllByText("KStV Zollern Tübingen")[0],
    ];
    const starts = names.map((name) => name.getBoundingClientRect().left);
    await expect(new Set(starts).size).toBe(1);
  },
};

/** Beside each other, the label stands level with the name. */
export const RecordValuesWide: Story = {
  args: RecordValues.args,
  render: (args) => (
    <div className={wide}>
      <OrgDataSection {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const label = middle(canvas.getAllByText("Gastgeber")[0]);
    const [name] = canvas.getAllByRole("link", {
      name: "KStV Rheno-Palatia Köln",
    });
    await expect(Math.abs(label - middle(name))).toBeLessThan(1);
  },
};

/** Stacked, the band keeps its distance from the label above it. */
export const RecordValuesNarrow: Story = {
  args: RecordValues.args,
  render: (args) => (
    <div className={narrow}>
      <OrgDataSection {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const label = canvas.getAllByText("Gastgeber")[0].getBoundingClientRect();
    const band = canvas
      .getAllByRole("img", { name: "Blau-Weiß-Gold" })[0]
      .getBoundingClientRect();
    await expect(band.top - label.bottom).toBeGreaterThanOrEqual(3);
  },
};

function middle(element: HTMLElement): number {
  const box = element.getBoundingClientRect();
  return box.top + box.height / 2;
}

export const WithContent: Story = {
  args: {
    rows: [],
    content: "Weiterer Inhalt, etwa ein Raster von Personen.",
  },
};
