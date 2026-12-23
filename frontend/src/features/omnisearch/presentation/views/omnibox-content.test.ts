import { describe, expect, it } from "vitest";
import {
  GLOBAL_SCOPE,
  keywordsFor,
  type ProblemCode,
} from "../../../../core/search-query/public-api/search-query";
import type {
  OmnisearchResult,
  ResultTarget,
} from "../../domain/public-api/omnisearch-facade";
import { omnisearchMessages } from "../messages/omnisearch-messages";
import {
  detailText,
  type OmniboxLinks,
  omniboxHints,
  omniboxProblem,
  omniboxSections,
  omniboxShown,
} from "./omnibox-content";

const messages = omnisearchMessages["de-DE"];
const day = (value: string) => `[${value}]`;

const NO_TARGET: ResultTarget = {
  type: "member",
  id: null,
  directoryId: null,
  semesterId: null,
  positionId: null,
  memberId: null,
};

const LINKS: OmniboxLinks = {
  result: (target) => `/${target.type}/${target.id ?? target.semesterId}`,
  all: (kind, query) =>
    kind === "semester" ? null : `/all/${kind}?q=${query}`,
};

function member(id: string, title: string): OmnisearchResult {
  return {
    kind: "member",
    title,
    details: [{ type: "text", value: "Bursch" }],
    highlights: [[0, 3]],
    score: 4,
    target: { ...NO_TARGET, id },
  };
}

function charge(semesterId: string, title: string): OmnisearchResult {
  return {
    kind: "charge",
    title,
    details: [
      { type: "text", value: "Domenik Weber" },
      { type: "flag", value: "discharged" },
    ],
    highlights: [],
    score: 3,
    target: {
      ...NO_TARGET,
      type: "assignment",
      semesterId,
      positionId: "p",
      memberId: "m-1",
    },
  };
}

const DOMENIK = member("m-1", "Domenik Weber");
const HANS = member("m-2", "Hans Weber");

describe("omniboxSections", () => {
  it("puts the best result first in its section, then what relates to it", () => {
    const { sections, best } = omniboxSections(
      {
        kind: "found",
        best: DOMENIK,
        kinds: [
          {
            kind: "member",
            results: [HANS, DOMENIK],
            total: 7,
            isUnavailable: false,
          },
          {
            kind: "charge",
            results: [charge("s-1", "Senior WS 2025/26")],
            total: 1,
            isUnavailable: false,
          },
        ],
        related: [charge("s-1", "Senior WS 2025/26")],
      },
      "Weber typ:mitglied OR typ:charge",
      messages,
      day,
      LINKS,
    );
    expect(sections.map((section) => section.id)).toEqual([
      "member",
      "related",
      "charge",
    ]);
    expect(sections[0]?.items.map((item) => item.title)).toEqual([
      "Domenik Weber",
      "Hans Weber",
    ]);
    expect(best).toBe(sections[0]?.items[0]?.id);
    expect(sections[0]?.items[0]?.href).toBe("/member/m-1");
    expect(sections[0]?.more).toEqual({
      label: "Alle 7 Mitglieder anzeigen",
      href: "/all/member?q=Weber OR",
    });
    expect(sections[1]?.title).toBe("Chargen und Ämter von Domenik Weber");
    expect(sections[1]?.items[0]?.details).toEqual([
      "Domenik Weber",
      "dechargiert",
    ]);
  });

  it("leaves out kinds without results, so hidden kinds look empty", () => {
    const { sections, best } = omniboxSections(
      {
        kind: "found",
        best: null,
        kinds: [
          { kind: "member", results: [], total: 0, isUnavailable: false },
          { kind: "file", results: [], total: 0, isUnavailable: true },
        ],
        related: [],
      },
      "Weber",
      messages,
      day,
      LINKS,
    );
    expect(best).toBeUndefined();
    expect(sections).toEqual([
      {
        id: "file",
        title: "Dateien und Ordner",
        total: 0,
        items: [],
        note: "Konnte gerade nicht durchsucht werden.",
      },
    ]);
  });

  it("links to all results only where the user can use the view", () => {
    const { sections } = omniboxSections(
      {
        kind: "found",
        best: null,
        kinds: [
          {
            kind: "semester",
            results: [
              {
                kind: "semester",
                title: "WS 2025/26",
                details: [{ type: "period", value: "2025-10-01/" }],
                highlights: [],
                score: 4,
                target: { ...NO_TARGET, type: "semester", id: "s-1" },
              },
            ],
            total: 1,
            isUnavailable: false,
          },
        ],
        related: [],
      },
      "WS",
      messages,
      day,
      LINKS,
    );
    expect(sections[0]?.more).toBeUndefined();
    expect(sections[0]?.items[0]?.details).toEqual(["seit [2025-10-01]"]);
  });
});

describe("detailText", () => {
  it("writes days, periods, and flags in words", () => {
    expect(
      detailText({ type: "date", value: "2025-03-12" }, messages, day),
    ).toBe("[2025-03-12]");
    expect(
      detailText(
        { type: "period", value: "2025-04-01/2025-09-30" },
        messages,
        day,
      ),
    ).toBe("[2025-04-01] – [2025-09-30]");
    expect(detailText({ type: "flag", value: "left" }, messages, day)).toBe(
      "ausgetreten",
    );
    expect(detailText({ type: "flag", value: "died" }, messages, day)).toBe(
      "verstorben",
    );
  });
});

describe("omniboxProblem", () => {
  const CODES: readonly ProblemCode[] = [
    "unknownKeyword",
    "missingValue",
    "unknownType",
    "invalidYesNo",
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

describe("omniboxHints", () => {
  it("offers every type and the plain filters in German", () => {
    const [types, filters] = omniboxHints(keywordsFor(GLOBAL_SCOPE), messages);
    expect(types?.chips.map((chip) => chip.label)).toEqual([
      "typ:mitglied",
      "typ:semester",
      "typ:position",
      "typ:charge",
      "typ:amt",
      "typ:datei",
    ]);
    expect(filters?.chips.map((chip) => chip.label)).toContain("mitglied:");
    expect(filters?.chips.map((chip) => chip.label)).toContain("nach:");
    expect(filters?.chips.map((chip) => chip.label)).not.toContain(
      "geändert-nach:",
    );
  });
});

describe("omniboxShown", () => {
  it("shows only the problem for a query with one", () => {
    const shown = omniboxShown(
      { kind: "unknown-filter" },
      [],
      messages,
      day,
      LINKS,
      () => {},
    );
    expect(shown).toEqual({
      status: "idle",
      sections: [],
      problem: { title: messages.unknownFilter },
    });
  });
});
