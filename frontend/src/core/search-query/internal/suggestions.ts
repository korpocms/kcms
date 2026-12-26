import {
  DEFAULT_SORTS,
  KEYWORDS,
  VIEWS,
  type ViewName,
  valueSuggestionsOf,
} from "./catalogue";
import {
  isGlobalKind,
  type Kind,
  type KeywordSuggestion,
  type Scope,
  type Sort,
} from "./model";

/**
 * The keywords a scope offers, for the empty state and autocomplete:
 * every keyword a kind of the global search understands there, only the
 * allowed ones in a view.
 * Sort fields are limited to the kinds of a view, types to those within
 * them.
 */
export function keywordsFor(scope: Scope): KeywordSuggestion[] {
  return KEYWORDS.filter((spec) =>
    scope.kind === "global"
      ? spec.kinds.some(isGlobalKind)
      : scope.allowed.includes(spec.name),
  ).map((spec) => {
    const values = valueSuggestionsOf(spec)?.filter(
      (value) =>
        scope.kind === "global" ||
        (spec.value === "sort"
          ? scope.types.some((kind) => value.kinds?.includes(kind))
          : spec.value !== "type" ||
            (value.kinds ?? []).every((kind) => scope.types.includes(kind))),
    );
    return {
      keyword: spec.name,
      en: spec.en,
      de: spec.de,
      value: spec.value,
      kinds: spec.kinds,
      ...(values === undefined ? {} : { values }),
    };
  });
}

/**
 * The scope of a view's search field: its fixed kinds and allowed
 * keywords (PRD 011), and for the file explorer the open folder.
 */
export function viewScope(view: ViewName, folder?: string): Scope {
  return {
    kind: "view",
    types: VIEWS[view].types,
    allowed: VIEWS[view].allowed,
    ...(VIEWS[view].sorts === undefined ? {} : { sorts: VIEWS[view].sorts }),
    ...(VIEWS[view].groups === undefined ? {} : { groups: VIEWS[view].groups }),
    ...(folder === undefined ? {} : { folder }),
  };
}

/** The sort of a kind without sort: (PRD 011, "Results can be sorted"). */
export function defaultSort(kind: Kind): Sort {
  return DEFAULT_SORTS[kind];
}
