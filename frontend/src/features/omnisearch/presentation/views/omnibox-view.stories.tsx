import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  GLOBAL_SCOPE,
  keywordsFor,
} from "../../../../core/search-query/public-api/search-query";
import preview from "../../../../../.storybook/preview";
import type {
  OmnisearchResult,
  ResultTarget,
} from "../../domain/public-api/omnisearch-facade";
import { type OmniboxContent, OmniboxView } from "./omnibox-view";

const NO_TARGET: ResultTarget = {
  type: "member",
  id: null,
  directoryId: null,
  semesterId: null,
  positionId: null,
  memberId: null,
};

const DOMENIK: OmnisearchResult = {
  kind: "member",
  title: "Domenik Weber",
  details: [{ type: "text", value: "Bursch aktiv" }],
  highlights: [[8, 13]],
  score: 4,
  target: { ...NO_TARGET, id: "domenik" },
};

const HANS: OmnisearchResult = {
  kind: "member",
  title: "Hans Weber",
  details: [
    { type: "text", value: "Alter Herr" },
    { type: "flag", value: "left" },
  ],
  highlights: [[5, 10]],
  score: 4,
  target: { ...NO_TARGET, id: "hans" },
};

const SENIOR: OmnisearchResult = {
  kind: "charge",
  title: "Senior WS 2025/26",
  details: [{ type: "text", value: "Domenik Weber" }],
  highlights: [],
  score: 4,
  target: {
    ...NO_TARGET,
    type: "assignment",
    semesterId: "ws25",
    positionId: "senior",
    memberId: "domenik",
  },
};

const KASSENWART: OmnisearchResult = {
  kind: "office",
  title: "Kassenwart SS 1998",
  details: [{ type: "text", value: "Hans Weber" }],
  highlights: [],
  score: 4,
  target: {
    ...NO_TARGET,
    type: "assignment",
    semesterId: "ss98",
    positionId: "kassenwart",
    memberId: "hans",
  },
};

const ANTRAG: OmnisearchResult = {
  kind: "file",
  title: "Antrag_Weber.pdf",
  details: [
    { type: "text", value: "Vorstand / Anträge" },
    { type: "text", value: "Anna Schmidt" },
    { type: "date", value: "2025-03-12" },
  ],
  highlights: [[7, 12]],
  score: 3,
  target: { ...NO_TARGET, type: "file", id: "antrag", directoryId: "antraege" },
};

const RESULTS: OmniboxContent = {
  kind: "results",
  text: "Weber",
  answer: {
    kind: "found",
    best: DOMENIK,
    kinds: [
      {
        kind: "member",
        results: [DOMENIK, HANS],
        total: 3,
        isUnavailable: false,
      },
      { kind: "office", results: [KASSENWART], total: 1, isUnavailable: false },
      { kind: "file", results: [ANTRAG], total: 5, isUnavailable: false },
      // Hidden by permissions: empty, so no section.
      { kind: "semester", results: [], total: 0, isUnavailable: false },
    ],
    related: [SENIOR],
  },
  isRefreshing: false,
};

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
      keywords: keywordsFor(GLOBAL_SCOPE),
    },
    links: {
      result: (target) => `#${target.type}-${target.id ?? target.semesterId}`,
      all: (kind, query) => `#alle-${kind}-${query}`,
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
      content: { kind: "hints" },
      keywords: keywordsFor(GLOBAL_SCOPE),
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
      content: { kind: "hints" },
      keywords: keywordsFor(GLOBAL_SCOPE),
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
    await expect(
      inDialog.getByRole("link", { name: /Hans Weber/ }),
    ).toHaveTextContent("ausgetreten");
    await expect(
      inDialog.getByRole("link", {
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
      keywords: [],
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
      keywords: [],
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
        text: "Weber",
        answer: {
          kind: "found",
          best: DOMENIK,
          kinds: [
            {
              kind: "member",
              results: [DOMENIK],
              total: 1,
              isUnavailable: false,
            },
            { kind: "file", results: [], total: 0, isUnavailable: true },
          ],
          related: [],
        },
        isRefreshing: false,
      },
      keywords: [],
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
      content: {
        kind: "results",
        text: "Wbrx",
        answer: { kind: "found", best: null, kinds: [], related: [] },
        isRefreshing: false,
      },
      keywords: [],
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
      keywords: [],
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
      keywords: [],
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
      keywords: [],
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
      keywords: [],
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await omnibox(canvasElement);
    await expect(
      within(dialog).getByText(/Ein Filter passt zu keiner/),
    ).toBeVisible();
  },
});
