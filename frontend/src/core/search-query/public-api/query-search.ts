import { useState } from "react";
import type { ViewName } from "../internal/catalogue";
import { keywordSpec } from "../internal/catalogue";
import { fold } from "../internal/fold";
import type {
  FilterKeyword,
  KeywordName,
  ParsedQuery,
} from "../internal/model";
import { withKeyword } from "../internal/serializer";
import {
  type QueryMarkData,
  tagSplit,
  useViewQuery,
  type ViewQueryHint,
  viewQueryHint,
} from "./view-query";

/**
 * A value a filter keyword takes on a page, such as the status "Fux":
 * its ID, what the query writes, other spellings that mean it, such as
 * "keiner" for "none", the label the menu and the tag show, how many
 * entries it shows, and more text a search for it may match, such as an
 * event's first day.
 */
export type QueryFilterValue = {
  readonly id: string;
  readonly value: string;
  readonly spellings?: readonly string[];
  readonly label: string;
  readonly count?: number;
  readonly matches?: string;
};

/**
 * A filter keyword a page offers in its menu, as a tag, and among the
 * suggestions (ADR 049). offers is "every" when the menu lists every
 * value and no filter means all of them, such as the statuses; "chosen"
 * when values are picked from the suggestions, the menu lists only
 * those, and no filter means none, such as events. glyph is handed on to
 * the suggestions. The view adds the titles of sections and suggestions,
 * which this module does not know.
 */
export type QueryFilter<Glyph> = {
  readonly keyword: FilterKeyword;
  readonly values: readonly QueryFilterValue[];
  readonly offers: "every" | "chosen";
  readonly glyph?: Glyph;
};

/**
 * A section of the filter menu, in the shape of the design system's
 * without its title; id is the keyword.
 */
export type QuerySection = {
  readonly kind: "multi";
  readonly id: FilterKeyword;
  readonly selectedIds: readonly string[];
  readonly defaultIds: readonly string[];
  readonly options: readonly {
    readonly id: string;
    readonly label: string;
    readonly count?: number;
  }[];
  readonly onChange: (ids: readonly string[]) => void;
};

/**
 * An entry of the search's suggestions, in the design system's shape
 * without its detail: a keyword to type, or a value of a keyword's
 * filter by ID.
 */
export type QuerySuggestion<Glyph> = {
  readonly id: string;
  readonly keyword: FilterKeyword;
  readonly valueId?: string;
  readonly label: string;
  readonly glyph?: Glyph;
  readonly onSelect: () => void;
};

/** Whether a change of the query was typed or made by a control. */
export type QueryChange = "typing" | "control";

/**
 * What a filter keyword chooses in a query: nothing, some values by ID,
 * or something the menu cannot show, such as -status:Fux, with its text.
 */
export type QueryChoice =
  | { readonly kind: "none" }
  | { readonly kind: "some"; readonly ids: readonly string[] }
  | { readonly kind: "custom"; readonly text: string };

/** The ID of the option that stands for a filter the menu cannot show. */
export const CUSTOM_CHOICE = "custom";

const SUGGESTED_PER_FILTER = 5;

/**
 * The search and filter of a view with the query as the one truth
 * (ADR 049). text is the query in the address; onText writes it, after
 * every keystroke as "typing" and after a control as "control". Every
 * filter of the given keywords shows as a tag instead of text: search is
 * the field without them, its marks, hint, and suggestions; sections are
 * the menu's sections for them; choice reads what the settled query
 * chooses, for filtering a list. write sets the whole query, such as for
 * a control the page keeps itself; reset removes the filters. The file
 * explorer passes its open folder, as useViewQuery takes it. tagged
 * names, for the parsed query, keywords of sections the page builds
 * itself, such as typ:, that leave the text too while the page shows
 * them as a tag.
 */
export function useQuerySearch<Glyph>(options: {
  readonly view: ViewName;
  readonly text: string;
  readonly onText: (text: string, change: QueryChange) => void;
  readonly filters: readonly QueryFilter<Glyph>[];
  readonly folder?: string;
  readonly tagged?: (query: ParsedQuery) => readonly KeywordName[];
}) {
  const { onText, filters } = options;
  const query = useViewQuery(options.view, options.text, options.folder);
  const [isTyping, setTyping] = useState(false);
  // While typing, a filter at the very end is still text, not a choice.
  const parsed = withoutTypedTail(query.parsed, isTyping);
  const split = tagSplit(
    query.parsed,
    [
      ...filters.map((filter) => filter.keyword),
      ...(options.tagged?.(query.parsed) ?? []),
    ],
    isTyping,
  );
  const write = (text: string): void => {
    setTyping(false);
    query.settle(text);
    onText(text, "control");
  };
  const type = (shown: string): void => {
    const text = split.join(shown);
    setTyping(/\S$/u.test(shown));
    query.type(text);
    onText(text, "typing");
  };
  // Adds a value to a filter, with the field's text replaced by shown.
  const add = (
    filter: QueryFilter<Glyph>,
    value: QueryFilterValue,
    shown: string,
  ): void => {
    const current = choiceOf(parsed, filter);
    const ids = current.kind === "some" ? current.ids : [];
    write(
      withKeyword(
        split.join(shown),
        filter.keyword,
        valuesOf(filter, [...ids.filter((id) => id !== value.id), value.id]),
      ),
    );
  };
  return {
    parsed,
    settled: query.settled,
    text: parsed.text,
    search: {
      query: split.text,
      marks: split.marks as readonly QueryMarkData[],
      hint: viewQueryHint(parsed) as ViewQueryHint,
      onQueryChange: type,
      onCommit: () => setTyping(false),
      suggestions: suggestionsOf(parsed, split.text, filters, type, add),
    },
    sections: filters.map((filter) => sectionOf(parsed, filter, write)),
    choice: (keyword: FilterKeyword): QueryChoice => {
      const filter = filters.find((candidate) => candidate.keyword === keyword);
      return filter === undefined
        ? { kind: "none" }
        : choiceOf(query.settled, filter);
    },
    write,
    reset: () =>
      write(
        filters.reduce(
          (text, filter) => withKeyword(text, filter.keyword, null),
          parsed.text,
        ),
      ),
  };
}

/**
 * The query without the keyword token at its very end while it is typed,
 * so the menu and the tags read only the filters already complete.
 */
export function withoutTypedTail(
  query: ParsedQuery,
  isTyping: boolean,
): ParsedQuery {
  return isTyping
    ? {
        ...query,
        tokens: query.tokens.filter(
          (token) =>
            token.type !== "keyword" || token.end !== query.text.length,
        ),
      }
    : query;
}

/**
 * What a filter keyword chooses in a query: its values by ID when every
 * filter of the keyword is included and names known values, which mean
 * OR; otherwise custom.
 */
export function choiceOf<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
): QueryChoice {
  const tokens = query.tokens.flatMap((token) =>
    token.type === "keyword" && token.keyword === filter.keyword ? [token] : [],
  );
  if (tokens.length === 0) {
    return { kind: "none" };
  }
  const matched = tokens.map((token) =>
    token.negated ? [] : matching(filter.values, token.value),
  );
  if (matched.some((values) => values.length === 0)) {
    return {
      kind: "custom",
      text: tokens
        .map((token) => query.text.slice(token.start, token.end))
        .join(" "),
    };
  }
  const ids = matched.flat().map((value) => value.id);
  return { kind: "some", ids: ids.filter((id, at) => ids.indexOf(id) === at) };
}

/** The values a typed value means, ignoring case and accents. */
function matching(
  values: readonly QueryFilterValue[],
  typed: string,
): readonly QueryFilterValue[] {
  const folded = fold(typed);
  return values.filter((value) =>
    [value.value, ...(value.spellings ?? [])].some(
      (spelling) => fold(spelling) === folded,
    ),
  );
}

/** What the query writes for the values with the IDs, in their order. */
function valuesOf<Glyph>(
  filter: QueryFilter<Glyph>,
  ids: readonly string[],
): readonly string[] {
  const values = filter.values
    .filter((value) => ids.includes(value.id))
    .map((value) => value.value);
  return values.filter((value, at) => values.indexOf(value) === at);
}

/**
 * The menu's section of a filter. A filter the menu cannot show is one
 * option with its text; choosing values replaces it.
 */
export function sectionOf<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
  write: (text: string) => void,
): QuerySection {
  const choice = choiceOf(query, filter);
  const every = filter.values.map((value) => value.id);
  const defaultIds = filter.offers === "every" ? every : [];
  const chosen =
    choice.kind === "some"
      ? choice.ids
      : choice.kind === "none"
        ? defaultIds
        : [];
  const options = filter.values
    .filter((value) => filter.offers === "every" || chosen.includes(value.id))
    .map((value) => ({
      id: value.id,
      label: value.label,
      ...(value.count === undefined ? {} : { count: value.count }),
    }));
  return {
    kind: "multi",
    id: filter.keyword,
    selectedIds: choice.kind === "custom" ? [CUSTOM_CHOICE] : chosen,
    defaultIds,
    options:
      choice.kind === "custom"
        ? [...options, { id: CUSTOM_CHOICE, label: choice.text }]
        : options,
    onChange: (ids) => {
      const picked = ids.filter((id) => id !== CUSTOM_CHOICE);
      const all =
        filter.offers === "every" && every.every((id) => picked.includes(id));
      if (filter.offers === "every" && picked.length === 0) {
        return;
      }
      write(
        withKeyword(
          query.text,
          filter.keyword,
          all || picked.length === 0 ? null : valuesOf(filter, picked),
        ),
      );
    },
  };
}

/**
 * What the search suggests for the field's text: on an empty field the
 * filter keywords, which it types; after a keyword, such as "status:F",
 * its values that contain what follows; otherwise the values that
 * contain every word, which replace the text. Values already chosen are
 * left out.
 */
export function suggestionsOf<Glyph>(
  query: ParsedQuery,
  shown: string,
  filters: readonly QueryFilter<Glyph>[],
  type: (shown: string) => void,
  add: (
    filter: QueryFilter<Glyph>,
    value: QueryFilterValue,
    shown: string,
  ) => void,
): readonly QuerySuggestion<Glyph>[] {
  if (shown.trim() === "") {
    return filters.map((filter) => {
      const spelling = `${keywordSpec(filter.keyword).de}:`;
      return {
        id: `keyword-${filter.keyword}`,
        keyword: filter.keyword,
        label: spelling,
        ...(filter.glyph === undefined ? {} : { glyph: filter.glyph }),
        onSelect: () => type(spelling),
      };
    });
  }
  const last = /(?:^|\s)([\p{L}-]+):(\S*)$/u.exec(shown);
  const after = filters.find((filter) => {
    const spec = keywordSpec(filter.keyword);
    return (
      last?.[1] !== undefined &&
      [spec.en, spec.de].some(
        (spelling) => fold(spelling) === fold(last[1] ?? ""),
      )
    );
  });
  if (last !== null && after !== undefined) {
    const rest = shown.slice(0, last.index).trimEnd();
    return valueSuggestions(query, after, [fold(last[2] ?? "")], (value) =>
      add(after, value, rest),
    );
  }
  const words = fold(shown)
    .split(/\s+/u)
    .filter((word) => word !== "");
  return filters.flatMap((filter) =>
    valueSuggestions(query, filter, words, (value) => add(filter, value, "")),
  );
}

function valueSuggestions<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
  words: readonly string[],
  onSelect: (value: QueryFilterValue) => void,
): readonly QuerySuggestion<Glyph>[] {
  const choice = choiceOf(query, filter);
  const chosen = choice.kind === "some" ? choice.ids : [];
  return filter.values
    .filter(
      (value) =>
        !chosen.includes(value.id) &&
        words.every((word) =>
          fold(`${value.label} ${value.matches ?? ""}`).includes(word),
        ),
    )
    .slice(0, SUGGESTED_PER_FILTER)
    .map((value) => ({
      id: `${filter.keyword}-${value.id}`,
      keyword: filter.keyword,
      valueId: value.id,
      label: value.label,
      ...(filter.glyph === undefined ? {} : { glyph: filter.glyph }),
      onSelect: () => onSelect(value),
    }));
}
