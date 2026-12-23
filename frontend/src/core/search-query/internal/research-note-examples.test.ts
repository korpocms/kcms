import { describe, expect, it } from "vitest";
import { FORMAT_GROUPS } from "./catalogue";
import { criteriaFor } from "./criteria";
import type {
  Criteria,
  Kind,
  ParsedQuery,
  ProblemCode,
  Scope,
  Sort,
} from "./model";
import { parseQuery } from "./parser";
import { viewScope } from "./suggestions";

/**
 * Every example of the research note "Omni Search Queries", with the
 * meaning the note gives it. Examples whose expected result needs data
 * are checked for their parsed meaning only; the backend tests their
 * results (ADR 042, ADR 044).
 */

const TODAY = "2026-12-23";
const ALL: Kind[] = ["member", "semester", "charge", "office", "file"];
const GLOBAL: Scope = { kind: "global" };

type Example = {
  readonly query: string;
  readonly scope?: Scope;
  readonly kinds: readonly Kind[];
  /** The criteria of one kind, with empty lists left out. */
  readonly criteria?: {
    readonly kind: Kind;
    readonly groups: Partial<Criteria>[];
  };
  readonly sort?: Sort;
  /** The problems, each with the part of the query it marks. */
  readonly problems?: readonly {
    readonly code: ProblemCode;
    readonly part: string;
    readonly fix?: string;
    readonly kinds?: readonly Kind[];
  }[];
};

function parse(query: string, scope: Scope = GLOBAL): ParsedQuery {
  return parseQuery(query, { scope, timeZone: "Europe/Berlin", today: TODAY });
}

function full(group: Partial<Criteria>): Criteria {
  return {
    words: [],
    phrases: [],
    excluded: [],
    filters: [],
    dates: [],
    ...group,
  };
}

function check(example: Example): void {
  const parsed = parse(example.query, example.scope);
  expect(parsed.kinds).toEqual(example.kinds);
  expect(
    parsed.problems.map((problem) => ({
      code: problem.code,
      part: example.query.slice(problem.start, problem.end),
      ...(problem.fix === undefined ? {} : { fix: problem.fix.replacement }),
      ...(example.problems?.some((expected) => expected.kinds !== undefined) &&
      problem.kinds !== undefined
        ? { kinds: problem.kinds }
        : {}),
    })),
  ).toEqual(example.problems ?? []);
  if (example.criteria !== undefined) {
    expect(criteriaFor(parsed, example.criteria.kind)).toEqual(
      example.criteria.groups.map(full),
    );
  }
  expect(parsed.sort).toEqual(example.sort);
}

const filter = (
  name: Criteria["filters"][number]["name"],
  values: string[],
  negated = false,
) => ({
  name,
  values,
  negated,
});

const IMAGES = [
  ...(FORMAT_GROUPS.find((group) => group.value === "image")?.extensions ?? []),
];

function examples(title: string, list: readonly Example[]): void {
  describe(title, () => {
    it.each(list.map((example) => [example.query, example] as const))(
      "%s",
      (_, example) => check(example),
    );
  });
}

examples("Free Text", [
  {
    query: "Domenik Weber",
    kinds: ALL,
    criteria: { kind: "member", groups: [{ words: ["Domenik", "Weber"] }] },
  },
  {
    query: "Weber",
    kinds: ALL,
    criteria: { kind: "file", groups: [{ words: ["Weber"] }] },
  },
  {
    query: "WS 2025/26",
    kinds: ALL,
    criteria: { kind: "semester", groups: [{ words: ["WS", "2025/26"] }] },
  },
  {
    query: "Domnik Webr",
    kinds: ALL,
    criteria: { kind: "member", groups: [{ words: ["Domnik", "Webr"] }] },
  },
  {
    query: "Getränkerechnung",
    kinds: ALL,
    criteria: { kind: "file", groups: [{ words: ["Getränkerechnung"] }] },
  },
]);

examples("Type", [
  {
    query: "type:member Domenik Weber",
    kinds: ["member"],
    criteria: { kind: "member", groups: [{ words: ["Domenik", "Weber"] }] },
  },
  {
    query: "typ:mitglied Domenik Weber",
    kinds: ["member"],
    criteria: { kind: "member", groups: [{ words: ["Domenik", "Weber"] }] },
  },
  {
    query: "typ:mitglied Mayer",
    kinds: ["member"],
    criteria: { kind: "member", groups: [{ words: ["Mayer"] }] },
  },
  {
    query: "type:file Getränkerechnung",
    kinds: ["file"],
    criteria: { kind: "file", groups: [{ words: ["Getränkerechnung"] }] },
  },
  {
    query: "typ:datei Getränkerechnungen",
    kinds: ["file"],
    criteria: { kind: "file", groups: [{ words: ["Getränkerechnungen"] }] },
  },
  {
    query: "typ:charge Senior",
    kinds: ["charge"],
    criteria: { kind: "charge", groups: [{ words: ["Senior"] }] },
  },
  {
    query: "typ:amt Hauswart",
    kinds: ["office"],
    criteria: { kind: "office", groups: [{ words: ["Hauswart"] }] },
  },
  {
    query: "typ:semester 2025",
    kinds: ["semester"],
    criteria: { kind: "semester", groups: [{ words: ["2025"] }] },
  },
]);

examples("Filters and Type Inference", [
  {
    query: "charge:x",
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [{ filters: [filter("position", ["x"])] }],
    },
  },
  {
    query: "charge:Senior",
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [{ filters: [filter("position", ["Senior"])] }],
    },
  },
  {
    query: "position:Senior",
    kinds: ["charge", "office"],
    criteria: {
      kind: "office",
      groups: [{ filters: [filter("position", ["Senior"])] }],
    },
  },
  {
    query: 'semester:"WS 2025/26" position:Senior',
    kinds: ["charge", "office"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [
            filter("semester", ["WS 2025/26"]),
            filter("position", ["Senior"]),
          ],
        },
      ],
    },
  },
  {
    // charge: chooses Chargen only, where position: also allows Ämter.
    query: 'charge:Senior semester:"WS 2025/26"',
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [
            filter("position", ["Senior"]),
            filter("semester", ["WS 2025/26"]),
          ],
        },
      ],
    },
  },
  {
    query: 'typ:charge semester:"WS 2025/26" position:Senior',
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [
            filter("semester", ["WS 2025/26"]),
            filter("position", ["Senior"]),
          ],
        },
      ],
    },
  },
  {
    query: "member:Weber charge:Senior",
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [
            filter("member", ["Weber"]),
            filter("position", ["Senior"]),
          ],
        },
      ],
    },
  },
  {
    query: 'mitglied:Weber semester:"WS 2025/26"',
    kinds: ["charge", "office"],
    criteria: {
      kind: "office",
      groups: [
        {
          filters: [
            filter("member", ["Weber"]),
            filter("semester", ["WS 2025/26"]),
          ],
        },
      ],
    },
  },
  {
    query: "charge:x dechargiert:nein",
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [
        { filters: [filter("position", ["x"]), filter("discharged", ["no"])] },
      ],
    },
  },
  {
    query: "folder:Vorstand Protokoll",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        { words: ["Protokoll"], filters: [filter("folder", ["Vorstand"])] },
      ],
    },
  },
  {
    query: "semester:WS 2025/26",
    kinds: ["charge", "office"],
    criteria: {
      kind: "charge",
      groups: [{ words: ["2025/26"], filters: [filter("semester", ["WS"])] }],
    },
  },
  {
    query: "typ:datei von:Weber Protokoll",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [{ words: ["Protokoll"], filters: [filter("by", ["Weber"])] }],
    },
  },
  {
    query: "von:Weber",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [{ filters: [filter("by", ["Weber"])] }],
    },
  },
  {
    query: "geändert-von:Weber",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [{ filters: [filter("changed-by", ["Weber"])] }],
    },
  },
  {
    query: "von:Weber -geändert-von:Weber",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          filters: [
            filter("by", ["Weber"]),
            filter("changed-by", ["Weber"], true),
          ],
        },
      ],
    },
  },
  {
    query: "type:member type:file Weber",
    kinds: ["member", "file"],
    criteria: { kind: "file", groups: [{ words: ["Weber"] }] },
  },
  {
    query: "type:member after:2025",
    kinds: [],
    problems: [
      { code: "filterNotForType", part: "after:2025", kinds: ["member"] },
    ],
  },
  {
    query: "Weber nach:2025",
    kinds: ["semester", "charge", "office", "file"],
    criteria: {
      kind: "file",
      groups: [
        {
          words: ["Weber"],
          dates: [{ field: "uploaded", from: "2026-01-01" }],
        },
      ],
    },
  },
  {
    query: 'type:file semester:"WS 2025/26"',
    kinds: [],
    problems: [
      {
        code: "filterNotForType",
        part: 'semester:"WS 2025/26"',
        kinds: ["file"],
      },
    ],
  },
  {
    query: 'folder:Vorstand semester:"WS 2025/26"',
    kinds: [],
    problems: [{ code: "filtersWithoutKind", part: 'semester:"WS 2025/26"' }],
  },
]);

examples("Dates", [
  {
    query: "type:file Getränkerechnung after:01.12.2025",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          words: ["Getränkerechnung"],
          dates: [{ field: "uploaded", from: "2025-12-02" }],
        },
      ],
    },
  },
  {
    query: "typ:datei Getränke nach:12.2025",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          words: ["Getränke"],
          dates: [{ field: "uploaded", from: "2026-01-01" }],
        },
      ],
    },
  },
  {
    query: "typ:datei Getränke ab:12.2025",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          words: ["Getränke"],
          dates: [{ field: "uploaded", from: "2025-12-01" }],
        },
      ],
    },
  },
  {
    query: "typ:datei Getränke in:2025",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          words: ["Getränke"],
          dates: [{ field: "uploaded", from: "2025-01-01", to: "2025-12-31" }],
        },
      ],
    },
  },
  {
    query: "typ:datei Getränke geändert-nach:01.12.2025",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          words: ["Getränke"],
          dates: [{ field: "changed", from: "2025-12-02" }],
        },
      ],
    },
  },
  {
    query: "position:Senior before:01.01.1900",
    kinds: ["charge", "office"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [filter("position", ["Senior"])],
          dates: [{ field: "start", to: "1899-12-31" }],
        },
      ],
    },
  },
  {
    query: "charge:x vor:1900",
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [filter("position", ["x"])],
          dates: [{ field: "start", to: "1899-12-31" }],
        },
      ],
    },
  },
  {
    query: "charge:x bis:1900",
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [filter("position", ["x"])],
          dates: [{ field: "start", to: "1900-12-31" }],
        },
      ],
    },
  },
  {
    query: "mitglied:Weber in:2025",
    kinds: ["charge", "office"],
    criteria: {
      kind: "office",
      groups: [
        {
          filters: [filter("member", ["Weber"])],
          dates: [{ field: "start", from: "2025-01-01", to: "2025-12-31" }],
        },
      ],
    },
  },
  {
    query: "type:file Protokoll after:01-12-2025",
    kinds: ["file"],
    problems: [{ code: "invalidDate", part: "after:01-12-2025" }],
    criteria: { kind: "file", groups: [{ words: ["Protokoll"] }] },
  },
]);

examples("Operators", [
  {
    query: "typ:mitglied Weber OR Müller",
    kinds: ["member"],
    criteria: {
      kind: "member",
      groups: [{ words: ["Weber"] }, { words: ["Müller"] }],
    },
  },
  {
    query: "typ:datei Protokoll -Entwurf",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [{ words: ["Protokoll"], excluded: ["Entwurf"] }],
    },
  },
  {
    query: "Müller-Lüdenscheidt",
    kinds: ALL,
    criteria: { kind: "member", groups: [{ words: ["Müller-Lüdenscheidt"] }] },
  },
  {
    query: "Haus oder Hof",
    kinds: ALL,
    criteria: { kind: "file", groups: [{ words: ["Haus", "oder", "Hof"] }] },
  },
]);

examples("Invalid Queries and Phrases", [
  {
    query: "mitglied:",
    kinds: ALL,
    problems: [{ code: "missingValue", part: "mitglied:" }],
  },
  {
    query: "typ:foo",
    kinds: ALL,
    problems: [{ code: "unknownType", part: "typ:foo" }],
  },
  {
    query: "dechargiert:vielleicht",
    kinds: ALL,
    problems: [{ code: "invalidYesNo", part: "dechargiert:vielleicht" }],
  },
  {
    query: "mitlgied:Weber",
    kinds: ALL,
    problems: [
      { code: "unknownKeyword", part: "mitlgied:Weber", fix: "mitglied:Weber" },
    ],
  },
  {
    query: "Notiz:Kasse",
    kinds: ALL,
    criteria: { kind: "file", groups: [{ words: ["Notiz:Kasse"] }] },
  },
  {
    query: "Protokoll 12:30",
    kinds: ALL,
    criteria: { kind: "file", groups: [{ words: ["Protokoll", "12:30"] }] },
  },
  {
    query: '"Domenik Weber"',
    kinds: ALL,
    criteria: { kind: "member", groups: [{ phrases: ["Domenik Weber"] }] },
  },
  {
    query: '"Domnik Weber"',
    kinds: ALL,
    criteria: { kind: "member", groups: [{ phrases: ["Domnik Weber"] }] },
  },
]);

examples("File Format", [
  {
    query: "format:pdf Protokoll",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [{ words: ["Protokoll"], filters: [filter("format", ["pdf"])] }],
    },
  },
  {
    query: "typ:datei format:bild ordner:Fotos",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        { filters: [filter("format", IMAGES), filter("folder", ["Fotos"])] },
      ],
    },
  },
  {
    query: "format:foo",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [{ filters: [filter("format", ["foo"])] }],
    },
  },
  {
    query: "format:",
    kinds: ALL,
    problems: [{ code: "missingValue", part: "format:" }],
  },
]);

examples("Files on Their Path", [
  {
    query: "Vorstand Protokoll",
    kinds: ALL,
    criteria: { kind: "file", groups: [{ words: ["Vorstand", "Protokoll"] }] },
  },
  {
    query: "Protokoll Sitzung Januar 2025",
    kinds: ALL,
    criteria: {
      kind: "file",
      groups: [{ words: ["Protokoll", "Sitzung", "Januar", "2025"] }],
    },
  },
  {
    query: "Rechnung 12.2025",
    kinds: ALL,
    criteria: { kind: "file", groups: [{ words: ["Rechnung", "12.2025"] }] },
  },
]);

examples("OR, Exclusion, and Repeated Filters", [
  {
    query: "typ:datei Protokoll OR Rechnung ordner:Vorstand",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        { words: ["Protokoll"], filters: [filter("folder", ["Vorstand"])] },
        { words: ["Rechnung"], filters: [filter("folder", ["Vorstand"])] },
      ],
    },
  },
  {
    query: 'charge:x charge:xx semester:"WS 2025/26"',
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [
            filter("position", ["x", "xx"]),
            filter("semester", ["WS 2025/26"]),
          ],
        },
      ],
    },
  },
  {
    query: "ordner:Vorstand ordner:Convent Protokoll",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          words: ["Protokoll"],
          filters: [filter("folder", ["Vorstand", "Convent"])],
        },
      ],
    },
  },
  {
    query: 'mitglied:Weber OR semester:"WS 2025/26"',
    kinds: ["charge", "office"],
    criteria: {
      kind: "charge",
      groups: [
        { filters: [filter("member", ["Weber"])] },
        { filters: [filter("semester", ["WS 2025/26"])] },
      ],
    },
  },
  {
    query: "Weber OR typ:datei",
    kinds: ["file"],
    problems: [{ code: "invalidOrOperand", part: "OR" }],
    criteria: { kind: "file", groups: [{ words: ["Weber"] }] },
  },
  {
    query: "Weber -typ:datei",
    kinds: ["member", "semester", "charge", "office"],
    criteria: { kind: "member", groups: [{ words: ["Weber"] }] },
  },
  {
    query: "charge:x -mitglied:Weber",
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [
        {
          filters: [
            filter("position", ["x"]),
            filter("member", ["Weber"], true),
          ],
        },
      ],
    },
  },
  {
    query: 'typ:datei Protokoll -"Entwurf alt"',
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [{ words: ["Protokoll"], excluded: ["Entwurf alt"] }],
    },
  },
  {
    query: "typ:datei -format:bild ordner:Fotos",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          filters: [
            filter("format", IMAGES, true),
            filter("folder", ["Fotos"]),
          ],
        },
      ],
    },
  },
]);

const MEMBERS = viewScope("members");
const SEMESTERS = viewScope("semesters");
const ASSIGNMENTS = viewScope("assignments");
const FILES_IN_VORSTAND = viewScope("files", "Vorstand");

examples("Views", [
  {
    query: "Weber",
    scope: MEMBERS,
    kinds: ["member"],
    criteria: { kind: "member", groups: [{ words: ["Weber"] }] },
  },
  {
    query: "typ:datei Weber",
    scope: MEMBERS,
    kinds: ["member"],
    problems: [
      { code: "notAllowedInView", part: "typ:datei", kinds: ["member"] },
    ],
    criteria: { kind: "member", groups: [{ words: ["Weber"] }] },
  },
  {
    query: "Protokoll",
    scope: FILES_IN_VORSTAND,
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        { words: ["Protokoll"], filters: [filter("folder", ["Vorstand"])] },
      ],
    },
  },
  {
    query: "ordner:Protokolle Januar",
    scope: FILES_IN_VORSTAND,
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        { words: ["Januar"], filters: [filter("folder", ["Protokolle"])] },
      ],
    },
  },
  {
    query: "ordner:Vorstand/Protokolle Januar",
    scope: FILES_IN_VORSTAND,
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [
        {
          words: ["Januar"],
          filters: [filter("folder", ["Vorstand/Protokolle"])],
        },
      ],
    },
  },
  {
    query: "Weber in:2025",
    scope: ASSIGNMENTS,
    kinds: ["charge", "office"],
    criteria: {
      kind: "charge",
      groups: [
        {
          words: ["Weber"],
          dates: [{ field: "start", from: "2025-01-01", to: "2025-12-31" }],
        },
      ],
    },
  },
]);

examples("Search in Views: Examples", [
  {
    query: "",
    scope: MEMBERS,
    kinds: ["member"],
    criteria: { kind: "member", groups: [{}] },
  },
  {
    query: "status:Fux Weber",
    scope: MEMBERS,
    kinds: ["member"],
    criteria: {
      kind: "member",
      groups: [{ words: ["Weber"], filters: [filter("status", ["Fux"])] }],
    },
  },
  {
    query: 'status:"Alter Herr" sort:status',
    scope: MEMBERS,
    kinds: ["member"],
    sort: { field: "status", direction: "asc" },
    criteria: {
      kind: "member",
      groups: [
        {
          filters: [filter("status", ["Alter Herr"])],
          sort: { field: "status", direction: "asc" },
        },
      ],
    },
  },
  {
    query: "Weber OR Müller",
    scope: MEMBERS,
    kinds: ["member"],
    problems: [{ code: "orInView", part: "OR" }],
    criteria: { kind: "member", groups: [{ words: ["Weber", "Müller"] }] },
  },
  {
    query: "nach:2025",
    scope: MEMBERS,
    kinds: ["member"],
    problems: [
      { code: "notAllowedInView", part: "nach:2025", kinds: ["member"] },
    ],
  },
  {
    query: "sort:größe-ab format:pdf",
    scope: viewScope("files", "Vorstand"),
    kinds: ["file"],
    sort: { field: "size", direction: "desc" },
    criteria: {
      kind: "file",
      groups: [
        {
          filters: [filter("format", ["pdf"]), filter("folder", ["Vorstand"])],
          sort: { field: "size", direction: "desc" },
        },
      ],
    },
  },
  {
    query: "endet-vor:heute",
    scope: SEMESTERS,
    kinds: ["semester"],
    criteria: {
      kind: "semester",
      groups: [{ dates: [{ field: "end", to: "2026-12-22" }] }],
    },
  },
  {
    query: "endet-ab:heute 2025",
    scope: SEMESTERS,
    kinds: ["semester"],
    criteria: {
      kind: "semester",
      groups: [
        { words: ["2025"], dates: [{ field: "end", from: "2026-12-23" }] },
      ],
    },
  },
  {
    query: "ab:heute",
    scope: SEMESTERS,
    kinds: ["semester"],
    criteria: {
      kind: "semester",
      groups: [{ dates: [{ field: "start", from: "2026-12-23" }] }],
    },
  },
  {
    query: "sort:name Weber",
    kinds: ALL,
    problems: [{ code: "sortNeedsSingleKind", part: "sort:name" }],
  },
  {
    query: "typ:mitglied status:Fux Weber",
    kinds: ["member"],
    criteria: {
      kind: "member",
      groups: [{ words: ["Weber"], filters: [filter("status", ["Fux"])] }],
    },
  },
]);

examples("Names", [
  { query: "Lüdenscheidt", kinds: ALL },
  {
    query: "von Bülow",
    kinds: ALL,
    criteria: { kind: "member", groups: [{ words: ["von", "Bülow"] }] },
  },
  {
    query: "von:Bülow",
    kinds: ["file"],
    criteria: {
      kind: "file",
      groups: [{ filters: [filter("by", ["Bülow"])] }],
    },
  },
  { query: "Cerevis", kinds: ALL },
  {
    query: 'semester:"SS 2025"',
    kinds: ["charge", "office"],
    criteria: {
      kind: "charge",
      groups: [{ filters: [filter("semester", ["SS 2025"])] }],
    },
  },
  {
    query: "TYP:DATEI Protokoll",
    kinds: ["file"],
    criteria: { kind: "file", groups: [{ words: ["Protokoll"] }] },
  },
  {
    query: "charge:XX",
    kinds: ["charge"],
    criteria: {
      kind: "charge",
      groups: [{ filters: [filter("position", ["XX"])] }],
    },
  },
]);

examples("Missing Permissions (parsed meaning only)", [
  { query: "charge:x", kinds: ["charge"] },
  { query: "Weber", kinds: ALL },
  { query: "typ:mitglied Weber", kinds: ["member"] },
]);

examples("Invalid queries in PRD 011", [
  {
    query: "typ:datei mitglied:Weber",
    kinds: [],
    problems: [
      {
        code: "filterNotForType",
        part: "mitglied:Weber",
        fix: "von:Weber",
        kinds: ["file"],
      },
    ],
  },
  {
    query: "nach:01-12-2025",
    kinds: ALL,
    problems: [{ code: "invalidDate", part: "nach:01-12-2025" }],
  },
]);
