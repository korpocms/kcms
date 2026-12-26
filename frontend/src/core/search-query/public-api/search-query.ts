import type * as Catalogue from "../internal/catalogue";
import { criteriaFor as criteriaOf } from "../internal/criteria";
import * as Model from "../internal/model";
import { keywordBySpelling } from "../internal/catalogue";
import { parseQuery as parse } from "../internal/parser";
import { tokenize } from "../internal/tokenizer";
import {
  withKeyword as write,
  withSort as writeSort,
} from "../internal/serializer";
import {
  defaultSort as defaultSortOf,
  keywordsFor as keywordsOf,
  viewScope as scopeOf,
} from "../internal/suggestions";

/*
 * The types of the language are declared in internal/model.ts, next to
 * the code that builds them, and named here for the modules that use
 * the language.
 */
export type ViewName = Catalogue.ViewName;
export type Criteria = Model.Criteria;
export type CriteriaDateField = Model.CriteriaDateField;
export type CriteriaFilterName = Model.CriteriaFilterName;
export type DateBasis = Model.DateBasis;
export type DateKeyword = Model.DateKeyword;
export type DateRange = Model.DateRange;
export type DateRelation = Model.DateRelation;
export type FilterKeyword = Model.FilterKeyword;
export type GroupDate = Model.GroupDate;
export type GroupFilter = Model.GroupFilter;
export type Kind = Model.Kind;
export type GlobalKind = Model.GlobalKind;
export type KeywordName = Model.KeywordName;
export type KeywordSuggestion = Model.KeywordSuggestion;
export type Language = Model.Language;
export type ParseContext = Model.ParseContext;
export type ParsedQuery = Model.ParsedQuery;
export type Problem = Model.Problem;
export type ProblemCode = Model.ProblemCode;
export type QueryGroup = Model.QueryGroup;
export type Scope = Model.Scope;
export type Sort = Model.Sort;
export type SortDirection = Model.SortDirection;
export type SortField = Model.SortField;
export type Token = Model.Token;
export type ValueSuggestion = Model.ValueSuggestion;
export type ValueType = Model.ValueType;

/**
 * Reads a query as the user typed it (PRD 011): its tokens for marks
 * and chips, the kinds it searches, its OR groups, its sort, and its
 * problems with positions and fixes. Without a type, the query searches
 * every kind that understands all its filters; a view fixes its kinds.
 * A query with problems is invalid; its groups hold only the valid
 * parts. context.today resolves heute and partial dates.
 */
export function parseQuery(text: string, context: ParseContext): ParsedQuery {
  return parse(text, context);
}

/**
 * The criteria to send to the API for one kind (ADR 042), one per OR
 * group that searches it; empty when the query does not search it.
 */
export function criteriaFor(
  query: ParsedQuery,
  kind: Kind,
): readonly Criteria[] {
  return criteriaOf(query, kind);
}

/**
 * The query with a keyword set to values in place, or removed for null,
 * leaving the rest of the text as typed, for filter controls. Several
 * values repeat the keyword, which means OR.
 */
export function withKeyword(
  text: string,
  keyword: KeywordName,
  values: readonly string[] | null,
): string {
  return write(text, keyword, values);
}

/** The query with its sort: set in place, or removed for null. */
export function withSort(text: string, sort: Sort | null): string {
  return writeSort(text, sort);
}

/** The keywords a scope offers, for help and autocomplete. */
export function keywordsFor(scope: Scope): readonly KeywordSuggestion[] {
  return keywordsOf(scope);
}

/**
 * The scope of a view's search field. The file explorer passes its open
 * folder, which every query keeps.
 */
export function viewScope(view: ViewName, folder?: string): Scope {
  return scopeOf(view, folder);
}

/** The sort of a kind when the query has no sort:. */
export function defaultSort(kind: Kind): Sort {
  return defaultSortOf(kind);
}

/** The scope of the global search. */
export const GLOBAL_SCOPE: Scope = { kind: "global" };

/** Whether the global search offers the kind; it never offers albums. */
export function isGlobalKind(kind: Kind): kind is GlobalKind {
  return Model.isGlobalKind(kind);
}

/**
 * Whether the query holds the keyword, also without a value, such as
 * sort: alone: the user chose it on purpose, so its control shows as a
 * tag even at its default.
 */
export function hasKeyword(query: ParsedQuery, keyword: KeywordName): boolean {
  return query.tokens.some(
    (token) => token.type === "keyword" && token.keyword === keyword,
  );
}

/**
 * The values a query gives a keyword, as written and without quotes,
 * leaving out excluded and empty ones, such as "Vorstand/Protokolle" for
 * ordner:"Vorstand/Protokolle". It reads the text alone, without a scope.
 */
export function keywordValuesIn(
  text: string,
  keyword: KeywordName,
): readonly string[] {
  return tokenize(text).flatMap((lexeme) =>
    lexeme.type === "word" &&
    !lexeme.negated &&
    lexeme.colon !== undefined &&
    lexeme.colon.value.trim() !== "" &&
    keywordBySpelling(lexeme.colon.name)?.spec.name === keyword
      ? [lexeme.colon.value]
      : [],
  );
}
