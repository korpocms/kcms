import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import type { HintChip, OmniboxContent, ResultItem } from "./omnibox-state";
import { OmniboxView } from "./omnibox-view";

const DOMENIK: ResultItem = {
  id: "domenik",
  title: "Domenik Weber",
  details: [{ type: "text", value: "Bursch aktiv", highlights: [] }],
  highlights: [[8, 13]],
  isGuess: false,
  href: "#member-domenik",
};

const HANS: ResultItem = {
  id: "hans",
  title: "Hans Weber",
  details: [
    { type: "text", value: "Alter Herr", highlights: [] },
    { type: "flag", value: "left", highlights: [] },
  ],
  highlights: [[5, 10]],
  isGuess: false,
  href: "#member-hans",
};

const SENIOR: ResultItem = {
  id: "senior",
  title: "Senior WS 2025/26",
  details: [{ type: "text", value: "Domenik Weber", highlights: [] }],
  highlights: [],
  isGuess: false,
  href: "#semester-ws25",
};

const KASSENWART: ResultItem = {
  id: "kassenwart",
  title: "Kassenwart SS 1998",
  details: [
    { type: "text", value: "Hans Weber", highlights: [] },
    { type: "flag", value: "discharged", highlights: [] },
  ],
  highlights: [],
  isGuess: false,
  href: "#semester-ss98",
};

const ANTRAG: ResultItem = {
  id: "antrag",
  title: "Antrag_Weber.pdf",
  details: [
    { type: "text", value: "Vorstand / Anträge", highlights: [] },
    { type: "text", value: "Anna Schmidt", highlights: [] },
    { type: "date", value: "2025-03-12", highlights: [] },
  ],
  highlights: [[7, 12]],
  isGuess: false,
  href: "#directory-antraege",
};

const RESULTS: OmniboxContent = {
  kind: "results",
  groups: [
    {
      kind: "kind",
      of: "member",
      total: 3,
      items: [DOMENIK, HANS],
      allHref: "#alle-member-Weber",
      isUnavailable: false,
    },
    { kind: "related", to: "Domenik Weber", items: [SENIOR] },
    {
      kind: "kind",
      of: "office",
      total: 1,
      items: [KASSENWART],
      allHref: "#alle-office-Weber",
      isUnavailable: false,
    },
    {
      kind: "kind",
      of: "file",
      total: 5,
      items: [ANTRAG],
      allHref: "#alle-file-Weber",
      isUnavailable: false,
    },
  ],
  best: "domenik",
  isRefreshing: false,
};

const chip = (label: string, insert: string = label): HintChip => ({
  label,
  insert,
});

const meta = preview.meta({
  title: "Features/Omnisearch/Omnibox",
  component: OmniboxView,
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
    state: {
      isOpen: true,
      query: "Weber",
      marks: [],
      content: RESULTS,
    },
    onOpen: fn(),
    onOpenChange: fn(),
    onQueryChange: fn(),
    onInsert: fn(),
  },
});

/** The omnibox that opened last; both themes render one. */
async function omnibox(canvasElement: HTMLElement): Promise<HTMLElement> {
  const body = within(canvasElement.ownerDocument.body);
  const dialog = (await body.findAllByRole("dialog", { name: "Suche" })).at(-1);
  if (dialog === undefined) {
    throw new Error("The omnibox did not open.");
  }
  await waitFor(() => expect(dialog).toBeVisible());
  return dialog;
}

export const Closed = meta.story({
  args: {
    state: {
      isOpen: false,
      query: "",
      marks: [],
      content: { kind: "hints", types: [], filters: [] },
    },
  },
  play: async ({ args, canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Suchen" });
    if (trigger === undefined) {
      throw new Error("The search button is missing.");
    }
    await userEvent.click(trigger);
    await expect(args.onOpen).toHaveBeenCalled();
  },
});

export const Hints = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "",
      marks: [],
      content: {
        kind: "hints",
        types: [
          chip("typ:mitglied", "typ:mitglied "),
          chip("typ:semester", "typ:semester "),
          chip("typ:charge", "typ:charge "),
          chip("typ:amt", "typ:amt "),
          chip("typ:datei", "typ:datei "),
        ],
        filters: [
          chip("mitglied:"),
          chip("semester:"),
          chip("ordner:"),
          chip("von:"),
          chip("format:"),
          chip("nach:"),
          chip("vor:"),
          chip("sort:"),
        ],
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await userEvent.click(
      within(dialog).getByRole("button", { name: "typ:mitglied" }),
    );
    await expect(args.onInsert).toHaveBeenCalledWith("typ:mitglied ");
  },
});

export const Results = meta.story({
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    const inDialog = within(dialog);
    const input = inDialog.getByRole("combobox", { name: "Suche" });
    // The best result is active first.
    const active = input.getAttribute("aria-activedescendant") ?? "";
    await expect(
      canvasElement.ownerDocument.getElementById(active),
    ).toHaveAttribute("href", "#member-domenik");
    await expect(
      inDialog.getByRole("group", {
        name: "Chargen und Ämter von Domenik Weber 1",
      }),
    ).toBeVisible();
    // A flag reads as a word.
    await expect(inDialog.getByText("Alter Herr · ausgetreten")).toBeVisible();
    await expect(
      inDialog.getByRole("option", {
        name: "Alle 5 Dateien und Ordner anzeigen",
      }),
    ).toHaveAttribute("href", "#alle-file-Weber");
    await expect(
      inDialog.queryByRole("group", { name: /^Semester/ }),
    ).toBeNull();
  },
});

export const Refreshing = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "Weber D",
      marks: [],
      content: { ...RESULTS, isRefreshing: true },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await expect(within(dialog).getByRole("listbox")).toHaveAttribute(
      "aria-busy",
      "true",
    );
  },
});

export const Loading = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "Weber",
      marks: [],
      content: { kind: "loading" },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await expect(within(dialog).getByText("Suche läuft …")).toBeInTheDocument();
  },
});

export const Unavailable = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "Weber",
      marks: [],
      content: {
        kind: "results",
        groups: [
          {
            kind: "kind",
            of: "member",
            total: 1,
            items: [DOMENIK],
            allHref: null,
            isUnavailable: false,
          },
          {
            kind: "kind",
            of: "file",
            total: 0,
            items: [],
            allHref: "#alle-file-Weber",
            isUnavailable: true,
          },
        ],
        best: "domenik",
        isRefreshing: false,
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await expect(
      within(dialog).getByText("Konnte gerade nicht durchsucht werden."),
    ).toBeVisible();
  },
});

export const NothingFound = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "Wbrx",
      marks: [],
      content: { kind: "results", groups: [], best: null, isRefreshing: false },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await expect(within(dialog).getByRole("status")).toHaveTextContent(
      "Keine Treffer für „Wbrx“",
    );
  },
});

export const Failed = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "Weber",
      marks: [],
      content: { kind: "failed" },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Die Suche ist gerade nicht möglich.",
    );
  },
});

export const Problem = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "mitlgied:Weber",
      marks: [
        { start: 0, end: 9, kind: "problem" },
        { start: 9, end: 14, kind: "value" },
      ],
      content: {
        kind: "problem",
        problem: {
          code: "unknownKeyword",
          part: "mitlgied:Weber",
          keyword: "mitlgied:",
          value: "Weber",
          kinds: [],
          replacement: "mitglied:Weber",
          fixed: "mitglied:Weber",
        },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    const inDialog = within(dialog);
    await expect(
      inDialog.getByText("Unbekanntes Stichwort „mitlgied:“"),
    ).toBeVisible();
    await userEvent.click(
      inDialog.getByRole("button", { name: "Korrigieren" }),
    );
    await expect(args.onQueryChange).toHaveBeenCalledWith("mitglied:Weber");
  },
});

export const FilterNotForType = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "typ:datei semester:2025",
      marks: [{ start: 10, end: 23, kind: "problem" }],
      content: {
        kind: "problem",
        problem: {
          code: "filterNotForType",
          part: "semester:2025",
          keyword: "semester:",
          value: "2025",
          kinds: ["file"],
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await expect(
      within(dialog).getByText("Dateien kennen keinen Filter semester:"),
    ).toBeVisible();
  },
});

export const UnknownFilter = meta.story({
  args: {
    state: {
      isOpen: true,
      query: "Weber",
      marks: [],
      content: { kind: "unknown-filter" },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await expect(
      within(dialog).getByText(/Ein Filter passt zu keiner/),
    ).toBeVisible();
  },
});
