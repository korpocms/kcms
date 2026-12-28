import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The parts of a problem of a query its message may name: the whole
 * part with the problem as typed, its keyword with the colon, such as
 * "mitglied:", the value after the colon, and the kinds it concerns as
 * one phrase, such as "Mitglieder und Dateien".
 */
export type ProblemParts = {
  readonly part: string;
  readonly keyword: string;
  readonly value: string;
  readonly kinds: string;
};

/**
 * The texts of the global search (PRD 011). Keywords such as typ: and
 * the example query are the query language, not UI text, and stay as
 * the user types them.
 */
export const omnisearchMessages = defineCatalog({
  "de-DE": {
    trigger: "Suchen",
    shortcut: { apple: "⌘K", other: "Strg+K" },
    label: "Suche",
    placeholder: "Mitglieder, Semester, Chargen und Dateien suchen …",
    loading: "Suche läuft …",
    failed:
      "Die Suche ist gerade nicht möglich. Bitte versuche es gleich noch einmal.",
    nothing: (query: string): string => `Keine Treffer für „${query}“`,
    cancel: "Abbrechen",
    footer: {
      move: "wählen",
      open: "öffnen",
      nextSection: "nächste Art",
      close: "schließen",
    },
    hints: {
      types: "Suchen nach",
      filters: "Filtern mit",
    },
    example: {
      text: "Ein paar Wörter genügen, zum Beispiel ein Name. Stichwörter schärfen die Suche:",
      query: 'charge:Senior semester:"WS 2025/26"',
    },
    /** The section titles, one per kind. */
    kinds: {
      member: "Mitglieder",
      semester: "Semester",
      charge: "Chargen",
      office: "Ämter",
      file: "Dateien und Ordner",
    },
    more: (count: string, kind: string): string =>
      `Alle ${count} ${kind} anzeigen`,
    related: (name: string): string => `Chargen und Ämter von ${name}`,
    unavailable: "Konnte gerade nicht durchsucht werden.",
    /** The note of a section that shows a guessed result. */
    guessed: "Ähnlich geschrieben oder gesprochen",
    /** Joins the notes of one section. */
    notes: (notes: readonly string[]): string => notes.join(" · "),
    flags: {
      left: "ausgetreten",
      died: "verstorben",
      discharged: "dechargiert",
    } as Readonly<Record<string, string>>,
    period: (from: string, to: string): string => `${from} – ${to}`,
    openPeriod: (from: string): string => `seit ${from}`,
    /** The kinds as a problem names them, such as "Dateien kennen …". */
    kindNames: {
      member: "Mitglieder",
      semester: "Semester",
      charge: "Chargen",
      office: "Ämter",
      file: "Dateien",
    },
    and: "und",
    fix: "Korrigieren",
    meant: (replacement: string): string => `Meinten Sie „${replacement}“?`,
    unknownFilter:
      "Ein Filter passt zu keiner der gesuchten Arten. Wähle mit typ: eine Art, die ihn kennt.",
    problems: {
      unknownKeyword: (parts) => `Unbekanntes Stichwort „${parts.keyword}“`,
      unknownType: (parts) =>
        `„${parts.value}“ ist keine Art. typ: kennt mitglied, semester, position, charge, amt und datei.`,
      invalidYesNo: (parts) =>
        `„${parts.keyword}“ erwartet ja, nein oder offen.`,
      unknownPeriod: (parts) =>
        `„${parts.keyword}“ erwartet laufend oder vergangen.`,
      unknownGrouping: (parts) =>
        `Nach „${parts.value}“ lässt sich hier nicht gruppieren.`,
      invalidDate: (parts) =>
        `„${parts.value}“ ist kein Datum. Schreibe zum Beispiel 01.12.2025, 2025-12-01, 12.2025, 2025 oder heute.`,
      invalidFormat: (parts) =>
        `„${parts.value}“ ist kein Dateiformat. Schreibe eine Endung wie pdf oder eine Gruppe wie bild, dokument, tabelle oder präsentation.`,
      unknownSortField: (parts) =>
        `Nach „${parts.value}“ lässt sich hier nicht sortieren.`,
      sortNeedsSingleKind: () =>
        "sort: geht nur, wenn die Suche eine einzige Art sucht, zum Beispiel typ:mitglied sort:name.",
      duplicateSort: (parts) =>
        `Nur die erste Sortierung zählt. Entferne „${parts.part}“.`,
      filterNotForType: (parts) =>
        `${parts.kinds} kennen keinen Filter ${parts.keyword}`,
      filtersWithoutKind: (parts) =>
        `Keine Art kennt alle diese Filter zusammen, auch nicht ${parts.keyword}`,
      invalidOrOperand: () =>
        "OR verbindet Wörter und Filter, aber keine Art und keine Sortierung.",
      orWithoutOperand: () =>
        "OR braucht davor und dahinter etwas, das es verbindet.",
      notAllowedInView: (parts) =>
        `${parts.keyword} geht nur in der globalen Suche.`,
      orInView: () => "OR geht nur in der globalen Suche.",
      queryTooLong: () => "Die Suche ist zu lang. Erlaubt sind 200 Zeichen.",
      tooManyWords: () =>
        "Die Suche hat zu viele Wörter. Erlaubt sind 10 Wörter und Phrasen.",
      tooManyFilters: () => "Die Suche hat zu viele Filter. Erlaubt sind 10.",
      tooManyAlternatives: () =>
        "Die Suche hat zu viele Alternativen. OR und ausgeschlossene Daten ergeben zusammen höchstens 32.",
    } satisfies Readonly<Record<string, (parts: ProblemParts) => string>>,
  },
});

/** The texts of the global search in one locale. */
export type OmnisearchMessages = (typeof omnisearchMessages)["de-DE"];
