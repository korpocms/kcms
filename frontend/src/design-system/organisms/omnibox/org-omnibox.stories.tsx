import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { type OmniboxSection, OrgOmnibox } from "./org-omnibox.tsx";

const SECTIONS: readonly OmniboxSection[] = [
  {
    id: "people",
    title: "Mitglieder",
    total: 3,
    glyph: glyphs.people,
    items: [
      {
        id: "domenik",
        title: "Domenik Weber",
        details: ["Bursch aktiv", "seit WS 2021/22"],
        highlights: [[8, 13]],
        href: "#domenik",
      },
      {
        id: "hans",
        title: "Hans Weber",
        details: ["Alter Herr", "ausgetreten 2019"],
        highlights: [[5, 10]],
        href: "#hans",
      },
      {
        id: "karl",
        title: "Karl Weber †",
        details: ["Alter Herr", "verstorben 2011"],
        highlights: [[5, 10]],
        href: "#karl",
      },
    ],
  },
  {
    id: "positions",
    title: "Chargen und Ämter",
    total: 6,
    glyph: glyphs.star,
    items: [
      {
        id: "senior",
        title: "Senior (x) · Domenik Weber",
        details: ["WS 2025/26", "noch nicht dechargiert"],
        highlights: [[21, 26]],
        href: "#senior",
      },
      {
        id: "kassenwart",
        title: "Kassenwart · Hans Weber",
        details: ["SS 1998"],
        highlights: [[18, 23]],
        href: "#kassenwart",
      },
    ],
    more: { label: "Alle 6 Chargen und Ämter anzeigen", href: "#chargen" },
  },
  {
    id: "documents",
    title: "Dateien",
    total: 5,
    glyph: glyphs.document,
    items: [
      {
        id: "antrag",
        title: "Antrag_Weber.pdf",
        details: ["Vorstand › Anträge", "12.03.2025", "240 KB"],
        highlights: [[7, 12]],
        href: "#antrag",
      },
    ],
    more: { label: "Alle 5 Dateien anzeigen", href: "#dateien" },
  },
];

const meta = {
  title: "Organisms/Omnibox",
  component: OrgOmnibox,
  // A pressed link would leave the test page, so the story keeps it here.
  decorators: [
    (Story) => (
      <div
        onClickCapture={(event) => {
          if ((event.target as Element).closest("a") !== null) {
            event.preventDefault();
          }
        }}
      >
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    label: "Suche",
    placeholder: "Mitglieder, Semester, Chargen und Dateien suchen …",
    isOpen: true,
    onOpenChange: fn(),
    query: "Weber",
    onQueryChange: fn(),
    onInsert: fn(),
    marks: [],
    sections: SECTIONS,
    best: "domenik",
    status: "ready",
    messages: {
      loading: "Suche läuft …",
      failed:
        "Die Suche ist gerade nicht möglich. Bitte versuche es gleich noch einmal.",
      nothing: "Keine Treffer für „Weber“",
      cancel: "Abbrechen",
    },
    footer: {
      move: "wählen",
      open: "öffnen",
      nextSection: "nächste Art",
      close: "schließen",
    },
  },
} satisfies Meta<typeof OrgOmnibox>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Both themes open a dialog; the one opened last holds the focus and
 * hides the other from assistive technology.
 */
async function openDialog(canvasElement: HTMLElement): Promise<HTMLElement> {
  const body = within(canvasElement.ownerDocument.body);
  const dialog = (await body.findAllByRole("dialog", { name: "Suche" })).at(-1);
  if (dialog === undefined) {
    throw new Error("The omnibox did not open.");
  }
  await waitFor(() => expect(dialog).toBeVisible());
  return dialog;
}

function activeOption(input: HTMLElement): string | null {
  const id = input.getAttribute("aria-activedescendant");
  return id === null
    ? null
    : (input.ownerDocument.getElementById(id)?.getAttribute("href") ?? null);
}

export const Idle: Story = {
  args: {
    query: "",
    sections: [],
    best: undefined,
    status: "idle",
    hints: [
      {
        title: "Suchen nach",
        chips: [
          { label: "typ:mitglied", insert: "typ:mitglied " },
          { label: "typ:semester", insert: "typ:semester " },
          { label: "charge:", insert: "charge:" },
          { label: "amt:", insert: "amt:" },
          { label: "typ:datei", insert: "typ:datei " },
        ],
      },
      {
        title: "Filtern mit",
        chips: [
          { label: "mitglied:", insert: "mitglied:" },
          { label: "semester:", insert: "semester:" },
          { label: "ordner:", insert: "ordner:" },
          { label: "von:", insert: "von:" },
          { label: "format:", insert: "format:" },
          { label: "nach:", insert: "nach:" },
          { label: "vor:", insert: "vor:" },
          { label: "sort:", insert: "sort:" },
        ],
      },
    ],
    example: {
      text: "Ein paar Wörter genügen, zum Beispiel ein Name. Stichwörter schärfen die Suche:",
      query: 'charge:Senior semester:"WS 2025/26"',
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    const inDialog = within(dialog);
    const input = inDialog.getByRole("combobox", { name: "Suche" });
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(inDialog.getByRole("button", { name: "semester:" }));
    await expect(args.onInsert).toHaveBeenCalledWith("semester:");
    // After a chip, typing goes on in the query.
    await waitFor(() => expect(input).toHaveFocus());
  },
};

export const Results: Story = {
  play: async ({ args, canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    const inDialog = within(dialog);
    const input = inDialog.getByRole("combobox", { name: "Suche" });
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveAttribute("aria-expanded", "true");
    await expect(
      inDialog.getByRole("group", { name: "Chargen und Ämter 6" }),
    ).toBeVisible();
    // The best result is active first.
    await expect(activeOption(input)).toBe("#domenik");
    await userEvent.keyboard("{ArrowDown}");
    await expect(activeOption(input)).toBe("#hans");
    // Tab goes to the first result of the next section, Shift+Tab back.
    await userEvent.keyboard("{Tab}");
    await expect(activeOption(input)).toBe("#senior");
    await userEvent.keyboard("{Tab}");
    await expect(activeOption(input)).toBe("#antrag");
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect(activeOption(input)).toBe("#senior");
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect(activeOption(input)).toBe("#domenik");
    // The arrows run over all sections, the links to all results included.
    await userEvent.keyboard("{ArrowUp}");
    await expect(activeOption(input)).toBe("#dateien");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(activeOption(input)).toBe("#hans");
    await expect(input).toHaveFocus();
    // Enter opens the active result, which closes the dialog.
    await userEvent.keyboard("{Enter}");
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
  },
};

export const Typing: Story = {
  args: { query: "Webe" },
  play: async ({ args, canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    const input = within(dialog).getByRole("combobox", { name: "Suche" });
    await waitFor(() => expect(input).toHaveFocus());
    await userEvent.keyboard("r");
    await expect(args.onQueryChange).toHaveBeenLastCalledWith("Weber");
    await userEvent.keyboard("{Escape}");
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
  },
};

export const Loading: Story = {
  args: { sections: [], best: undefined, status: "loading" },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(within(dialog).getByText("Suche läuft …")).toBeInTheDocument();
  },
};

// New results are on their way while the previous ones stay.
export const LoadingWithResults: Story = {
  args: { status: "loading" },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(within(dialog).getByRole("listbox")).toHaveAttribute(
      "aria-busy",
      "true",
    );
  },
};

export const Failed: Story = {
  args: { sections: [], best: undefined, status: "failed" },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Die Suche ist gerade nicht möglich.",
    );
  },
};

export const NothingFound: Story = {
  args: { query: "Wbr", sections: [], best: undefined, status: "ready" },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    const input = within(dialog).getByRole("combobox", { name: "Suche" });
    await expect(input).toHaveAttribute("aria-expanded", "false");
    await expect(within(dialog).getByRole("status")).toHaveTextContent(
      "Keine Treffer für „Weber“",
    );
  },
};

// A group that could not be searched says so under its title.
export const SectionNote: Story = {
  args: {
    sections: [
      SECTIONS[0] as OmniboxSection,
      {
        id: "documents",
        title: "Dateien",
        total: 0,
        glyph: glyphs.document,
        items: [],
        note: "Konnte gerade nicht durchsucht werden.",
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(
      within(dialog).getByRole("group", { name: "Dateien 0" }),
    ).toHaveTextContent("Konnte gerade nicht durchsucht werden.");
  },
};

// A matched nickname is emphasised in its detail; a result found only by
// a guess, such as Weyber for Weber, shows its parts in the guess look.
export const Guesses: Story = {
  args: {
    query: "Weber",
    best: "domenik",
    sections: [
      {
        id: "people",
        title: "Mitglieder",
        total: 2,
        glyph: glyphs.people,
        note: "Ähnlich geschrieben oder gesprochen",
        items: [
          {
            id: "domenik",
            title: "Domenik Weber",
            details: [
              "Bursch aktiv",
              { text: "Biername Weberknecht", highlights: [[9, 14]] },
            ],
            highlights: [[8, 13]],
            href: "#domenik",
          },
          {
            id: "jonas",
            title: "Jonas Weyber",
            details: ["Fux", { text: "Biername Wäber", highlights: [[9, 14]] }],
            highlights: [[6, 12]],
            isGuess: true,
            href: "#jonas",
          },
        ],
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    const inDialog = within(dialog);
    const [nickname] = inDialog.getAllByText("Weber", { selector: "mark" });
    await expect(nickname).toBeVisible();
    for (const text of ["Weyber", "Wäber"]) {
      const mark = inDialog.getByText(text, { selector: "mark" });
      await expect(getComputedStyle(mark).textDecorationStyle).toBe("dotted");
    }
    await expect(
      inDialog.getByRole("group", { name: "Mitglieder 2" }),
    ).toHaveTextContent("Ähnlich geschrieben oder gesprochen");
  },
};

// A misspelt keyword, marked in the query, with a fix.
export const Problem: Story = {
  args: {
    query: "mitlgied:Weber",
    marks: [
      { start: 0, end: 9, kind: "problem" },
      { start: 9, end: 14, kind: "value" },
    ],
    sections: [],
    best: undefined,
    status: "ready",
    messages: {
      loading: "Suche läuft …",
      failed: "Die Suche ist gerade nicht möglich.",
      nothing: "Keine Treffer für „mitlgied:Weber“",
      cancel: "Abbrechen",
    },
    problem: {
      title: "Unbekanntes Stichwort „mitlgied:“",
      detail: "Meinten Sie „mitglied:Weber“?",
      fix: { label: "Korrigieren", onPress: fn() },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Korrigieren" }),
    );
    await expect(args.problem?.fix?.onPress).toHaveBeenCalledTimes(1);
  },
};

// On a phone the omnibox fills the screen; a button beside the query
// closes it.
export const PhoneCancel: Story = {
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ args, canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Abbrechen" }),
    );
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
  },
};

/**
 * Filters as tags before the query: × removes one, and Backspace at the
 * start of the empty query removes the last.
 */
export const WithTags: Story = {
  args: {
    query: "",
    tags: [
      {
        id: "type",
        name: "typ",
        value: "datei",
        isNegated: false,
        text: { value: "datei", onChange: fn() },
        onRemove: fn(),
      },
      {
        id: "-status",
        name: "status",
        value: "Fux",
        isNegated: true,
        text: { value: "Fux", onChange: fn() },
        onRemove: fn(),
      },
    ],
    tagLabels: {
      edit: (name) => `${name} ändern`,
      remove: (name) => `Filter ${name} entfernen`,
      not: "nicht",
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    const inDialog = within(dialog);
    await expect(
      inDialog.getByRole("button", {
        name: "status: nicht Fux, status (nicht) ändern",
      }),
    ).toBeVisible();
    await userEvent.click(
      inDialog.getByRole("button", { name: "Filter typ entfernen" }),
    );
    await expect(args.tags?.[0]?.onRemove).toHaveBeenCalled();
    await userEvent.click(inDialog.getByRole("combobox"));
    await userEvent.keyboard("{Backspace}");
    await expect(args.tags?.[1]?.onRemove).toHaveBeenCalled();
  },
};
