import { describe, expect, it } from "vitest";
import { omnisearchMessages } from "../messages/omnisearch-messages";
import {
  detailText,
  omniboxProblem,
  omniboxSection,
  omniboxShown,
} from "./omnibox-content";
import type { QueryProblemCode, ResultItem } from "./omnibox-state";

const messages = omnisearchMessages["de-DE"];
const day = (value: string) => `[${value}]`;
const count = (value: number) => `#${value}`;

const SENIOR: ResultItem = {
  id: "senior",
  title: "Senior WS 2025/26",
  details: [
    { type: "text", value: "Domenik Weber", highlights: [] },
    { type: "flag", value: "discharged", highlights: [] },
  ],
  highlights: [],
  isGuess: false,
  href: "/semester/s-1",
};

describe("omniboxSection", () => {
  it("titles a kind, links to all its results, and formats details", () => {
    expect(
      omniboxSection(
        {
          kind: "kind",
          of: "charge",
          total: 6,
          items: [SENIOR],
          allHref: "/chargen",
          isUnavailable: false,
        },
        messages,
        day,
        count,
      ),
    ).toEqual({
      id: "charge",
      title: "Chargen",
      total: 6,
      glyph: expect.anything(),
      items: [{ ...SENIOR, details: ["Domenik Weber", "dechargiert"] }],
      more: { label: "Alle #6 Chargen anzeigen", href: "/chargen" },
    });
  });

  it("says when a kind could not be searched, without a link", () => {
    expect(
      omniboxSection(
        {
          kind: "kind",
          of: "file",
          total: 0,
          items: [],
          allHref: "/dateien",
          isUnavailable: true,
        },
        messages,
        day,
        count,
      ),
    ).toEqual({
      id: "file",
      title: "Dateien und Ordner",
      total: 0,
      glyph: expect.anything(),
      items: [],
      note: "Konnte gerade nicht durchsucht werden.",
    });
  });

  it("notes a guessed result and shows a matched Biername", () => {
    const paula: ResultItem = {
      id: "paula",
      title: "Paula Weber",
      details: [
        { type: "text", value: "Fuxmajor", highlights: [[0, 3]] },
        { type: "text", value: "Bursch", highlights: [] },
      ],
      highlights: [[6, 11]],
      isGuess: true,
      href: "/member/m-1",
    };
    expect(
      omniboxSection(
        {
          kind: "kind",
          of: "member",
          total: 1,
          items: [paula],
          allHref: null,
          isUnavailable: false,
        },
        messages,
        day,
        count,
      ),
    ).toEqual({
      id: "member",
      title: "Mitglieder",
      total: 1,
      glyph: expect.anything(),
      items: [
        {
          ...paula,
          details: [{ text: "Fuxmajor", highlights: [[0, 3]] }, "Bursch"],
        },
      ],
      note: "Ähnlich geschrieben oder gesprochen",
    });
  });

  it("joins the guess note to the note that a kind could not be searched", () => {
    expect(
      omniboxSection(
        {
          kind: "kind",
          of: "file",
          total: 1,
          items: [{ ...SENIOR, isGuess: true }],
          allHref: null,
          isUnavailable: true,
        },
        messages,
        day,
        count,
      ).note,
    ).toBe(
      "Konnte gerade nicht durchsucht werden. · Ähnlich geschrieben oder gesprochen",
    );
  });

  it("names related results after the best one", () => {
    expect(
      omniboxSection(
        { kind: "related", to: "Domenik Weber", items: [SENIOR] },
        messages,
        day,
        count,
      ),
    ).toMatchObject({
      id: "related",
      title: "Chargen und Ämter von Domenik Weber",
      total: 1,
    });
  });
});

describe("detailText", () => {
  it("writes days, periods, and flags in words", () => {
    expect(
      detailText(
        { type: "date", value: "2025-03-12", highlights: [] },
        messages,
        day,
      ),
    ).toBe("[2025-03-12]");
    expect(
      detailText(
        { type: "period", value: "2025-04-01/2025-09-30", highlights: [] },
        messages,
        day,
      ),
    ).toBe("[2025-04-01] – [2025-09-30]");
    expect(
      detailText(
        { type: "period", value: "2025-10-01/", highlights: [] },
        messages,
        day,
      ),
    ).toBe("seit [2025-10-01]");
    expect(
      detailText(
        { type: "flag", value: "left", highlights: [] },
        messages,
        day,
      ),
    ).toBe("ausgetreten");
    expect(
      detailText(
        { type: "flag", value: "died", highlights: [] },
        messages,
        day,
      ),
    ).toBe("verstorben");
  });
});

describe("omniboxProblem", () => {
  const CODES: readonly QueryProblemCode[] = [
    "unknownKeyword",
    "unknownType",
    "invalidYesNo",
    "unknownPeriod",
    "unknownGrouping",
    "invalidDate",
    "invalidFormat",
    "unknownSortField",
    "sortNeedsSingleKind",
    "duplicateSort",
    "filterNotForType",
    "filtersWithoutKind",
    "invalidOrOperand",
    "orWithoutOperand",
    "notAllowedInView",
    "orInView",
    "queryTooLong",
    "tooManyWords",
    "tooManyFilters",
    "tooManyAlternatives",
  ];

  it.each(CODES)("explains %s", (code) => {
    const problem = omniboxProblem(
      {
        code,
        part: "semester:x",
        keyword: "semester:",
        value: "x",
        kinds: ["file"],
      },
      messages,
      () => {},
    );
    expect(problem.title).not.toBe("");
    expect(problem.fix).toBeUndefined();
  });

  it("names the kinds that do not know a filter", () => {
    const problem = omniboxProblem(
      {
        code: "filterNotForType",
        part: "semester:x",
        keyword: "semester:",
        value: "x",
        kinds: ["member", "file"],
      },
      messages,
      () => {},
    );
    expect(problem.title).toBe(
      "Mitglieder und Dateien kennen keinen Filter semester:",
    );
  });

  it("offers the fix of a misspelt keyword", () => {
    const fixed: string[] = [];
    const problem = omniboxProblem(
      {
        code: "unknownKeyword",
        part: "mitlgied:Weber",
        keyword: "mitlgied:",
        value: "Weber",
        kinds: [],
        replacement: "mitglied:Weber",
        fixed: "mitglied:Weber",
      },
      messages,
      (text) => fixed.push(text),
    );
    expect(problem.title).toBe("Unbekanntes Stichwort „mitlgied:“");
    expect(problem.detail).toBe("Meinten Sie „mitglied:Weber“?");
    problem.fix?.onPress();
    expect(fixed).toEqual(["mitglied:Weber"]);
  });
});

describe("omniboxShown", () => {
  it("shows only the problem for a filter the server does not know", () => {
    expect(
      omniboxShown({ kind: "unknown-filter" }, messages, day, count, () => {}),
    ).toEqual({
      status: "idle",
      sections: [],
      problem: { title: messages.unknownFilter },
    });
  });

  it("keeps previous results while new ones load, the best one set apart", () => {
    const shown = omniboxShown(
      {
        kind: "results",
        groups: [{ kind: "related", to: "Domenik Weber", items: [SENIOR] }],
        best: "senior",
        isRefreshing: true,
      },
      messages,
      day,
      count,
      () => {},
    );
    expect(shown.status).toBe("loading");
    expect(shown.best).toBe("senior");
  });
});
