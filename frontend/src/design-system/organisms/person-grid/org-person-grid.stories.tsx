import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgPersonGrid } from "./org-person-grid.tsx";

const meta = {
  title: "Organisms/PersonGrid",
  component: OrgPersonGrid,
  args: {
    label: "Personen",
    emptyText: "Niemand gefunden.",
    groups: [
      {
        id: "aktive",
        title: "Aktive",
        people: [
          {
            id: "1",
            name: "Anna Berg",
            nickname: "„Bergziege“",
            href: "#anna",
            detail: "Aktive · seit 2021",
            badges: [{ label: "Senior", tone: "primary" }],
            highlights: [
              {
                id: "birthday",
                glyph: glyphs.cake,
                glyphLabel: "Geburtstag",
                tone: "warning",
                text: "Sa., 27.12.",
              },
            ],
          },
          {
            id: "2",
            name: "Jonas Klein",
            href: "#jonas",
            detail: "Aktive",
            pictureBadge: { label: "Du", glyph: glyphs.user, tone: "primary" },
          },
        ],
      },
      {
        id: "alte-herren",
        title: "Alte Herren",
        people: [
          {
            id: "3",
            name: "Heiner Niehaus",
            href: "#heiner",
            detail: "Alter Herr",
          },
          {
            id: "4",
            name: "Hermann Vogel",
            href: "#hermann",
            detail: "Alter Herr",
            badges: [{ label: "† 12.03.2024", tone: "neutral" }],
          },
        ],
      },
    ],
  },
} satisfies Meta<typeof OrgPersonGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Grouped: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Aktive (2)" })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "Heiner Niehaus" })[0],
    ).toHaveAttribute("href", "#heiner");
    await expect(canvas.getAllByText("Sa., 27.12.")[0]).toBeVisible();
  },
};

export const Ungrouped: Story = {
  args: {
    groups: [
      {
        id: "all",
        people: [
          { id: "1", name: "Anna Berg", href: "#anna" },
          { id: "2", name: "Jonas Klein", href: "#jonas" },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("heading")).toHaveLength(0);
    await expect(
      canvas.getAllByRole("link", { name: "Jonas Klein" })[0],
    ).toBeVisible();
  },
};

export const List: Story = {
  args: {
    layout: "list",
    groups: [
      {
        id: "chargen",
        people: [
          { id: "1", name: "Anna Berg", href: "#anna", detail: "Senior" },
          { id: "2", name: "Jonas Klein", href: "#jonas", detail: "Consenior" },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Jonas Klein" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("Consenior")[0]).toBeVisible();
  },
};

/** The person open in a record panel stands out. */
export const WithSelected: Story = {
  args: { selectedId: "2" },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Jonas Klein" })) {
      await expect(link).toHaveAttribute("aria-current", "true");
    }
  },
};

export const Empty: Story = {
  args: { groups: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Niemand gefunden.")[0]).toBeVisible();
  },
};

export const Loading: Story = {
  args: { loadingLabel: "Wird geladen …" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Wird geladen …")[0]).toBeInTheDocument();
  },
};

// People found by a search: the matched parts of the name and nickname
// stand out, and a person found only by a guess, such as Weyber for
// Weber, shows them in the guess look.
export const Matched: Story = {
  args: {
    groups: [
      {
        id: "aktive",
        title: "Aktive",
        people: [
          {
            id: "1",
            name: "Anna Weber",
            nickname: "„Weberknecht“",
            href: "#anna",
            detail: "Aktive",
            match: { name: [[5, 10]], nickname: [[1, 6]], isGuess: false },
          },
          {
            id: "2",
            name: "Jonas Weyber",
            nickname: "„Bergziege“",
            href: "#jonas",
            detail: "Fux",
            match: { name: [[6, 12]], nickname: [], isGuess: true },
          },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Anna Weber" })[0],
    ).toHaveAttribute("href", "#anna");
    const [name, nickname] = canvas.getAllByText("Weber", {
      selector: "mark",
    });
    await expect(name).toBeVisible();
    await expect(nickname).toBeVisible();
    for (const guess of canvas.getAllByText("Weyber", { selector: "mark" })) {
      await expect(getComputedStyle(guess).textDecorationStyle).toBe("dotted");
    }
  },
};

/** Rows of a flat section, one without a page to open, each with an action. */
export const Divided: Story = {
  args: {
    layout: "divided",
    groups: [
      {
        id: "people",
        people: [
          {
            id: "1",
            name: "Anna Berg",
            href: "#anna",
            action: {
              label: "Anna Berg entfernen",
              glyph: glyphs.close,
              onPress: fn(),
            },
          },
          {
            id: "2",
            name: "Jonas Klein",
            pictureBadge: { label: "Du", glyph: glyphs.user, tone: "primary" },
          },
        ],
      },
    ],
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.queryAllByRole("link")).toHaveLength(
      canvas.getAllByRole("link", { name: "Anna Berg" }).length,
    );
    await expect(canvas.getAllByText("Jonas Klein")[0]).toBeVisible();
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Anna Berg entfernen" })[0],
    );
    await expect(
      args.groups[0]?.people[0]?.action?.onPress,
    ).toHaveBeenCalledTimes(1);
  },
};
