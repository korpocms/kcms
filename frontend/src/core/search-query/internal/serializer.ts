import {
  FORMAT_GROUPS,
  keywordBySpelling,
  keywordSpec,
  listed,
  GROUPS,
  NO_STATUS,
  PERIODS,
  SORT_DIRECTIONS,
  SORT_FIELDS,
  spell,
  TODAY,
  TYPES,
  YES_NO,
} from "./catalogue";
import type { KeywordName, Language, Sort } from "./model";
import { readSort } from "./parser";
import { type Lexeme, tokenize, writeValue } from "./tokenizer";

type Written = Extract<Lexeme, { type: "word" }> & {
  readonly colon: { readonly name: string; readonly value: string };
};

function keywordLexemes(
  lexemes: readonly Lexeme[],
  keyword: KeywordName,
): Written[] {
  return lexemes.filter(
    (lexeme): lexeme is Written =>
      lexeme.type === "word" &&
      lexeme.colon !== undefined &&
      keywordBySpelling(lexeme.colon.name)?.spec.name === keyword,
  );
}

/**
 * The language a query is written in: that of its first keyword spelled
 * differently in English and German, else German.
 */
function languageOf(lexemes: readonly Lexeme[]): Language {
  for (const lexeme of lexemes) {
    if (lexeme.type === "word" && lexeme.colon !== undefined) {
      const found = keywordBySpelling(lexeme.colon.name)?.language;
      if (found !== undefined) {
        return found;
      }
    }
  }
  return "de";
}

/** A listed value such as ja, heute, or bild in the given language. */
function translated(
  keyword: KeywordName,
  value: string,
  language: Language,
): string {
  const spec = keywordSpec(keyword);
  const lists = {
    type: [TYPES],
    yesNo: [YES_NO],
    format: [FORMAT_GROUPS],
    date: [[TODAY]],
    text: keyword === "status" ? [[NO_STATUS]] : [],
    sort: [],
    period: [PERIODS],
    group: [GROUPS],
  }[spec.value];
  for (const list of lists) {
    const found = listed(list, value);
    if (found !== null) {
      return spell(found.value, language);
    }
  }
  return value;
}

/**
 * Replaces the parts of text, keeping everything else as the user
 * typed it. Removed parts take the whitespace after them, or before
 * them at the end of the text.
 */
function replaceParts(
  text: string,
  parts: readonly Written[],
  replacement: string,
): string {
  if (parts.length === 0) {
    if (replacement === "") {
      return text;
    }
    const rest = text.replace(/\s+$/u, "");
    return rest === "" ? replacement : `${rest} ${replacement}`;
  }
  let result = "";
  let cursor = 0;
  parts.forEach((part, index) => {
    const written = index === 0 ? replacement : "";
    const before = result + text.slice(cursor, part.start);
    cursor = part.end;
    if (written !== "") {
      result = before + written;
    } else if (before.trim() === "") {
      result = before;
      cursor += /^\s*/u.exec(text.slice(cursor))?.[0].length ?? 0;
    } else {
      result = before.replace(/\s+$/u, "");
    }
  });
  return result + text.slice(cursor);
}

/**
 * The query with a keyword set to values, written without a value for
 * none, which means every value the user chose on purpose, or removed
 * for null (PRD 011, "Filter controls write the query"). The keyword is
 * replaced where it first stands, every other occurrence, also an
 * excluded one, is removed, and the rest of the text stays as typed. A
 * keyword already in the query keeps its spelling; a new one is spelled
 * in the query's language, German by default. Values from a fixed list,
 * such as heute or ja, follow that language too; values with spaces are
 * quoted. Several values are written once, joined by commas, which
 * means OR. sign says which filters of the keyword change: the included
 * ones by default, or the excluded ones, written with "-"; the others stay.
 * null without sign removes both.
 */
export function withKeyword(
  text: string,
  keyword: KeywordName,
  values: readonly string[] | null,
  sign?: "included" | "excluded",
): string {
  const lexemes = tokenize(text);
  const all = keywordLexemes(lexemes, keyword);
  const parts =
    values === null && sign === undefined
      ? all
      : all.filter((part) => part.negated === (sign === "excluded"));
  const minus = sign === "excluded" ? "-" : "";
  const spec = keywordSpec(keyword);
  const existing = all[0]?.colon.name;
  const language =
    (existing === undefined
      ? undefined
      : keywordBySpelling(existing)?.language) ?? languageOf(lexemes);
  const spelling = existing ?? spell(spec, language);
  const replacement =
    values?.length === 0
      ? `${minus}${spelling}:`
      : values === null
        ? ""
        : `${minus}${spelling}:${writeValue(
            values
              .map((value) => translated(keyword, value, language))
              .join(","),
          )}`;
  return replaceParts(text, parts, replacement);
}

/**
 * The query with its sort: set, or removed for null. The direction is
 * left out only for A to Z, which everyone expects; for dates and sizes
 * it is written even when natural, as in the research note's
 * sort:größe-ab, and so is every unnatural one, such as sort:start-auf.
 * Field names follow the language of the sort: already there, else of
 * the query.
 */
export function withSort(text: string, sort: Sort | null): string {
  const lexemes = tokenize(text);
  const parts = keywordLexemes(lexemes, "sort");
  if (sort === null) {
    return replaceParts(text, parts, "");
  }
  const existing =
    parts[0] === undefined ? null : readSort(parts[0].colon.value);
  const language = existing?.language ?? languageOf(lexemes);
  const field = SORT_FIELDS.find((candidate) => candidate.value === sort.field);
  if (field === undefined) {
    return text;
  }
  const direction = SORT_DIRECTIONS.find(
    (candidate) => candidate.value === sort.direction,
  );
  const suffix =
    (sort.direction === "asc" && field.natural === "asc") ||
    direction === undefined
      ? ""
      : `-${spell(direction, language)}`;
  const spelling = parts[0]?.colon.name ?? "sort";
  return replaceParts(
    text,
    parts,
    `${spelling}:${writeValue(`${spell(field, language)}${suffix}`)}`,
  );
}
