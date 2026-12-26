import {
  COUNTERPARTS,
  closestSpelling,
  FORMAT_GROUPS,
  GROUPS,
  type KeywordSpec,
  KEYWORDS,
  keywordBySpelling,
  keywordSpec,
  listed,
  NO_STATUS,
  PERIODS,
  SORT_DIRECTIONS,
  SORT_FIELDS,
  sortFieldsFor,
  spell,
  spellingsOf,
  TODAY,
  TYPES,
  YES_NO,
} from "./catalogue";
import { complementOf, parseDate, rangeOf } from "./dates";
import { closest } from "./edit-distance";
import { fold } from "./fold";
import {
  ALL_KINDS,
  type DateBasis,
  type DateRange,
  type FilterKeyword,
  type GroupDate,
  type GroupFilter,
  type Kind,
  type KeywordName,
  type Language,
  type ParseContext,
  type ParsedQuery,
  type Problem,
  type ProblemCode,
  type QueryGroup,
  type Sort,
  type SortDirection,
  type SortField,
  type Token,
} from "./model";
import { type Lexeme, readValues, tokenize, writeValue } from "./tokenizer";

/** The longest query, in characters (ADR 042). */
export const MAX_QUERY_LENGTH = 200;
/** The most words and phrases, and the most filters, of a query. */
export const MAX_TERMS = 10;
/**
 * The most OR groups a query may expand to, such as 4 for
 * "a OR b c OR d", so that a request stays small.
 */
export const MAX_GROUPS = 32;

/** One way a term of the query can match; a slot of several is an OR. */
type Alternative =
  | { readonly type: "word" | "phrase" | "excluded"; readonly text: string }
  | {
      readonly type: "filter";
      readonly item: number;
      readonly keyword: FilterKeyword;
      readonly values: readonly string[];
      readonly negated: boolean;
      readonly kinds: readonly Kind[];
    }
  | {
      readonly type: "date";
      readonly item: number;
      readonly basis: DateBasis;
      readonly range: DateRange;
      readonly kinds: readonly Kind[];
    };

/** A token and what it means for the query. */
type Item =
  | { readonly token: Token; readonly part: "or" | "invalid" }
  | {
      readonly token: Token;
      readonly part: "type";
      readonly kinds: readonly Kind[];
    }
  | { readonly token: Token; readonly part: "sort"; readonly value: string }
  | {
      readonly token: Token;
      readonly part: "term";
      readonly spec?: KeywordSpec;
      readonly alternatives: readonly Alternative[];
    };

const SORT_FAMILY: Readonly<Record<Kind, string>> = {
  member: "member",
  semester: "semester",
  charge: "assignment",
  office: "assignment",
  file: "file",
  album: "album",
};

/**
 * Reads a query (PRD 011, research note "Omni Search Queries"): its
 * tokens, the kinds it searches, its OR groups, its sort, and its
 * problems. Invalid parts are left out of the groups.
 */
export function parseQuery(text: string, context: ParseContext): ParsedQuery {
  const problems = new Problems();
  const scope = context.scope;
  const view = scope.kind === "view" ? scope : null;
  const items = tokenize(text).map((lexeme) =>
    classify(lexeme, context, problems),
  );
  const tokens = items.map((item) => item.token);

  const types = chosenTypes(items, view?.types);
  const slots = slotsOf(items, view !== null, problems);
  const refused = checkLimits(
    text,
    items,
    slots,
    view?.folder !== undefined,
    problems,
  );
  const preset: GroupFilter | null =
    view?.folder !== undefined
      ? { keyword: "folder", values: [view.folder], negated: false }
      : null;
  const explicitTypes = items.some((item) => item.part === "type");
  const groups = (refused ? [] : combinations(slots)).map((alternatives) =>
    groupOf(alternatives, types.kinds, preset),
  );
  reportKindProblems(
    items,
    groups,
    types.kinds,
    explicitTypes || types.excluded,
    language(tokens),
    problems,
  );

  const kinds = refused
    ? []
    : types.kinds.filter((kind) =>
        groups.some((group) => group.group.kinds.includes(kind)),
      );
  const sort = sortOf(items, kinds, view?.sorts, problems);
  return {
    text,
    tokens,
    kinds,
    groups: refused ? [] : groups.map((group) => group.group),
    ...(sort === null ? {} : { sort }),
    problems: problems.list(),
  };
}

class Problems {
  private readonly problems: Problem[] = [];

  add(token: Token, code: ProblemCode, extra: Partial<Problem> = {}): void {
    this.addAt(token.start, token.end, code, extra);
  }

  addAt(
    start: number,
    end: number,
    code: ProblemCode,
    extra: Partial<Problem> = {},
  ): void {
    if (
      !this.problems.some(
        (problem) =>
          problem.start === start &&
          problem.end === end &&
          problem.code === code,
      )
    ) {
      this.problems.push({ ...extra, start, end, code });
    }
  }

  list(): Problem[] {
    return [...this.problems].sort((a, b) => a.start - b.start);
  }
}

const minus = (negated: boolean): string => (negated ? "-" : "");

function classify(
  lexeme: Lexeme,
  context: ParseContext,
  problems: Problems,
): Item {
  if (lexeme.type === "or") {
    return { token: { ...lexeme, negated: false }, part: "or" };
  }
  const { start, end, negated } = lexeme;
  if (lexeme.type === "phrase") {
    return {
      token: { type: "phrase", start, end, negated, text: lexeme.text },
      part: "term",
      alternatives: [
        { type: negated ? "excluded" : "phrase", text: lexeme.text },
      ],
    };
  }
  const word: Item = {
    token: { type: "word", start, end, negated, text: lexeme.text },
    part: "term",
    alternatives: [{ type: negated ? "excluded" : "word", text: lexeme.text }],
  };
  if (lexeme.colon === undefined) {
    return word;
  }
  const { name, value } = lexeme.colon;
  const scope = context.scope;
  const found = keywordBySpelling(name);
  if (found === null) {
    const allowed = KEYWORDS.filter(
      (spec) => scope.kind === "global" || scope.allowed.includes(spec.name),
    );
    const near = /^[\p{L}-]+$/u.test(name)
      ? closestSpelling(fold(name), allowed)
      : null;
    if (near === null) {
      return word;
    }
    problems.add(word.token, "unknownKeyword", {
      keyword: near.spec.name,
      fix: {
        replacement: `${minus(negated)}${near.spelling}:${writeValue(value)}`,
      },
    });
    return { token: word.token, part: "invalid" };
  }
  const spec = found.spec;
  const base = {
    start,
    end,
    negated,
    type: "keyword" as const,
    spelling: name,
    keyword: spec.name,
    value,
    values: readValues(value),
  };
  const invalid = (code: ProblemCode, fix?: string): Item => {
    problems.add(base, code, {
      keyword: spec.name,
      ...(fix === undefined
        ? {}
        : {
            fix: { replacement: `${minus(negated)}${name}:${writeValue(fix)}` },
          }),
    });
    return { token: base, part: "invalid" };
  };
  // A keyword the view does not offer reads like a typo, so a view never
  // hints at filters it cannot apply (PRD 011).
  if (scope.kind === "view" && !scope.allowed.includes(spec.name)) {
    problems.add(base, "unknownKeyword", { keyword: spec.name });
    return { token: base, part: "invalid" };
  }
  // A keyword without a value filters nothing, as on GitHub: status:
  // alone means every status. One the view lacks stays unknown.
  if (value.trim() === "") {
    return { token: base, part: "invalid" };
  }
  if (spec.value === "group") {
    // A grouping is how the view shows its list: it is read from its
    // token, and the search leaves it out.
    const offered = GROUPS.filter(
      (group) =>
        scope.kind === "view" && (scope.groups ?? []).includes(group.value),
    );
    return listed(offered, value) === null
      ? invalid("unknownGrouping", nearValue(value, spellingsOf(offered)))
      : { token: base, part: "invalid" };
  }
  if (spec.value === "period") {
    // A period is the end filter it stands for, such as laufend for
    // endet-ab:heute, kept as zeitraum: so its control reads it back.
    // ponytail: two periods mean both ends at once, which finds nothing;
    // the menu writes zeitraum: alone for both.
    const period = listed(PERIODS, value);
    if (period === null) {
      return invalid("unknownPeriod", nearValue(value, spellingsOf(PERIODS)));
    }
    const end = keywordSpec(period.value.end);
    const item = classify(
      {
        ...lexeme,
        colon: { name: end.de, value: TODAY.de },
      },
      context,
      problems,
    );
    return { ...item, token: { ...base } };
  }
  const kinds = spec.kinds;
  switch (spec.value) {
    case "type": {
      const type = listed(TYPES, value);
      if (type === null) {
        return invalid("unknownType", nearValue(value, spellingsOf(TYPES)));
      }
      // A view with several kinds, the Chargen table, takes a type that
      // narrows them, but none outside them.
      if (
        scope.kind === "view" &&
        type.value.kinds.some((kind) => !scope.types.includes(kind))
      ) {
        problems.add(base, "notAllowedInView", {
          keyword: spec.name,
          kinds: scope.types,
        });
        return { token: base, part: "invalid" };
      }
      return { token: base, part: "type", kinds: type.value.kinds };
    }
    case "sort":
      return { token: base, part: "sort", value };
    case "yesNo": {
      const answer = listed(YES_NO, value);
      if (answer === null) {
        return invalid("invalidYesNo", nearValue(value, spellingsOf(YES_NO)));
      }
      return filterItem(base, spec, [answer.value.value], kinds);
    }
    case "format": {
      const formats = base.values.map(formatValues);
      if (formats.some((each) => each === null)) {
        return invalid("invalidFormat");
      }
      return filterItem(base, spec, formats.flat() as string[], kinds);
    }
    case "date": {
      const span = parseDate(value, context.today);
      if (span === null || spec.date === undefined) {
        return invalid("invalidDate");
      }
      const range = rangeOf(spec.date.relation, span);
      const basis = spec.date.basis;
      const ranges = negated ? complementOf(range) : [range];
      return {
        token: { ...base, range },
        part: "term",
        spec,
        alternatives: ranges.map((each) => ({
          type: "date",
          item: start,
          basis,
          range: each,
          kinds,
        })),
      };
    }
    case "text": {
      const values = base.values.map((each) =>
        spec.name === "status" && listed([NO_STATUS], each) !== null
          ? NO_STATUS.value
          : each,
      );
      return filterItem(base, spec, values, kinds);
    }
  }
}

function filterItem(
  token: Token,
  spec: KeywordSpec,
  values: readonly string[],
  kinds: readonly Kind[],
): Item {
  return {
    token,
    part: "term",
    spec,
    alternatives: [
      {
        type: "filter",
        item: token.start,
        keyword: spec.name as FilterKeyword,
        values,
        negated: token.negated,
        kinds,
      },
    ],
  };
}

/** A listed value close to a typed one, for a fix such as typ:mitglied. */
function nearValue(
  value: string,
  spellings: readonly string[],
): string | undefined {
  return closest(fold(value), spellings, 1) ?? undefined;
}

/**
 * The extensions a format: value means: a group's extensions, or the
 * extension itself, lowercase and without a leading dot. Any extension
 * is valid (research note, "format:foo"); text that cannot be one is
 * null.
 */
function formatValues(value: string): string[] | null {
  const group = listed(FORMAT_GROUPS, value);
  if (group !== null) {
    return [...group.value.extensions];
  }
  const extension = value.trim().replace(/^\./u, "").toLowerCase();
  return /^[\p{L}\p{N}]+$/u.test(extension) ? [extension] : null;
}

function checkLimits(
  text: string,
  items: readonly Item[],
  slots: readonly Alternative[][],
  hasPreset: boolean,
  problems: Problems,
): boolean {
  let refused = false;
  if (text.length > MAX_QUERY_LENGTH) {
    problems.addAt(MAX_QUERY_LENGTH, text.length, "queryTooLong");
    refused = true;
  }
  const words = items.filter(
    (item) => item.token.type === "word" || item.token.type === "phrase",
  );
  const excess = words[MAX_TERMS];
  if (excess !== undefined) {
    problems.add(excess.token, "tooManyWords");
    refused = true;
  }
  const filters = items.filter(
    (item) =>
      item.token.type === "keyword" &&
      item.token.keyword !== "type" &&
      item.token.keyword !== "sort",
  );
  const excessFilter = filters[hasPreset ? MAX_TERMS - 1 : MAX_TERMS];
  if (excessFilter !== undefined) {
    problems.add(excessFilter.token, "tooManyFilters");
    refused = true;
  }
  const alternatives = slots.reduce((count, slot) => count * slot.length, 1);
  if (alternatives > MAX_GROUPS) {
    problems.addAt(0, text.length, "tooManyAlternatives");
    refused = true;
  }
  return refused;
}

/**
 * The kinds the types of a query choose among a view's fixed kinds, or
 * among every kind in the global search: the union of the typed types,
 * or all of them without one, minus the excluded types.
 */
function chosenTypes(
  items: readonly Item[],
  fixed: readonly Kind[] | undefined,
): { kinds: readonly Kind[]; excluded: boolean } {
  const all = fixed ?? ALL_KINDS;
  const types = items.flatMap((item) => (item.part === "type" ? [item] : []));
  const chosen = types.filter((item) => !item.token.negated);
  const excluded = new Set(
    types.filter((item) => item.token.negated).flatMap((item) => item.kinds),
  );
  const included =
    chosen.length === 0
      ? all
      : all.filter((kind) => chosen.some((item) => item.kinds.includes(kind)));
  return {
    kinds: included.filter((kind) => !excluded.has(kind)),
    excluded: excluded.size > 0,
  };
}

/**
 * The terms of the query as slots of alternatives: OR joins its two
 * neighbours into one slot, and a date keyword typed twice is one slot,
 * since the same filter twice means OR (PRD 011). Other filters typed
 * twice are joined into one filter with several values in groupOf.
 */
function slotsOf(
  items: readonly Item[],
  inView: boolean,
  problems: Problems,
): Alternative[][] {
  const joinsLeft = new Set<number>();
  items.forEach((item, index) => {
    if (item.part !== "or") {
      return;
    }
    if (inView) {
      problems.add(item.token, "orInView");
      return;
    }
    const left = items[index - 1];
    const right = items[index + 1];
    if (
      left === undefined ||
      right === undefined ||
      left.part === "or" ||
      right.part === "or"
    ) {
      problems.add(item.token, "orWithoutOperand");
      return;
    }
    const global = (operand: Item): boolean =>
      operand.part === "type" ||
      operand.part === "sort" ||
      (operand.token.type === "keyword" &&
        (operand.token.keyword === "type" || operand.token.keyword === "sort"));
    if (global(left) || global(right)) {
      problems.add(item.token, "invalidOrOperand");
      return;
    }
    joinsLeft.add(index + 1);
  });

  const slots: Alternative[][] = [];
  const slotOfItem = new Map<number, Alternative[]>();
  const slotOfDate = new Map<KeywordName, Alternative[]>();
  items.forEach((item, index) => {
    if (item.part !== "term") {
      return;
    }
    const previous = joinsLeft.has(index)
      ? slotOfItem.get(index - 2)
      : undefined;
    const name = item.spec?.name;
    const repeatedDate =
      item.spec?.date !== undefined && !item.token.negated && name !== undefined
        ? slotOfDate.get(name)
        : undefined;
    const slot = previous ?? repeatedDate ?? [];
    if (slot.length === 0) {
      slots.push(slot);
    }
    slot.push(...item.alternatives);
    slotOfItem.set(index, slot);
    if (
      item.spec?.date !== undefined &&
      !item.token.negated &&
      name !== undefined
    ) {
      slotOfDate.set(name, slot);
    }
  });
  return slots.filter((slot) => slot.length > 0);
}

/** Every way to pick one alternative of each slot. */
function combinations(slots: readonly Alternative[][]): Alternative[][] {
  let result: Alternative[][] = [[]];
  for (const slot of slots) {
    result = result.flatMap((picked) =>
      slot.map((alternative) => [...picked, alternative]),
    );
  }
  return result;
}

type BuiltGroup = {
  readonly group: QueryGroup;
  /** The filters and dates of the group, in query order. */
  readonly conditions: readonly Extract<Alternative, { item: number }>[];
};

function groupOf(
  alternatives: readonly Alternative[],
  types: readonly Kind[],
  preset: GroupFilter | null,
): BuiltGroup {
  const words: string[] = [];
  const phrases: string[] = [];
  const excluded: string[] = [];
  const filters: GroupFilter[] = [];
  const dates: GroupDate[] = [];
  const conditions: Extract<Alternative, { item: number }>[] = [];
  let kinds = types;
  for (const alternative of alternatives) {
    switch (alternative.type) {
      case "word":
        words.push(alternative.text);
        break;
      case "phrase":
        phrases.push(alternative.text);
        break;
      case "excluded":
        excluded.push(alternative.text);
        break;
      case "filter": {
        conditions.push(alternative);
        kinds = kinds.filter((kind) => alternative.kinds.includes(kind));
        const same = filters.findIndex(
          (filter) =>
            filter.keyword === alternative.keyword &&
            filter.negated === alternative.negated,
        );
        const existing = filters[same];
        if (existing === undefined) {
          filters.push({
            keyword: alternative.keyword,
            values: [...alternative.values],
            negated: alternative.negated,
          });
        } else {
          filters[same] = {
            ...existing,
            values: [...new Set([...existing.values, ...alternative.values])],
          };
        }
        break;
      }
      case "date":
        conditions.push(alternative);
        kinds = kinds.filter((kind) => alternative.kinds.includes(kind));
        dates.push({ basis: alternative.basis, ...alternative.range });
        break;
    }
  }
  if (preset !== null) {
    filters.push(preset);
  }
  return {
    group: { kinds, words, phrases, excluded, filters, dates },
    conditions,
  };
}

/**
 * Reports filters the chosen types do not understand, naming the filter
 * that does when there is one (filterNotForType), and filters no kind
 * understands together (filtersWithoutKind). Such groups search no kind.
 */
function reportKindProblems(
  items: readonly Item[],
  groups: readonly BuiltGroup[],
  types: readonly Kind[],
  typesChosen: boolean,
  queryLanguage: Language,
  problems: Problems,
): void {
  const tokenAt = (start: number): Token | undefined =>
    items.find((item) => item.token.start === start)?.token;
  const flagged = new Set<number>();
  for (const condition of groups.flatMap((group) => group.conditions)) {
    const token = tokenAt(condition.item);
    if (
      token === undefined ||
      token.type !== "keyword" ||
      flagged.has(condition.item)
    ) {
      continue;
    }
    if (types.some((kind) => condition.kinds.includes(kind))) {
      continue;
    }
    flagged.add(condition.item);
    problems.add(
      token,
      typesChosen ? "filterNotForType" : "filtersWithoutKind",
      {
        keyword: token.keyword,
        kinds: types,
        ...counterpartFix(token, types, queryLanguage),
      },
    );
  }
  for (const built of groups) {
    if (built.group.kinds.length > 0) {
      continue;
    }
    let kinds = types;
    for (const condition of built.conditions) {
      kinds = kinds.filter((kind) => condition.kinds.includes(kind));
      if (kinds.length === 0) {
        const token = tokenAt(condition.item);
        if (token?.type === "keyword" && !flagged.has(condition.item)) {
          problems.add(token, "filtersWithoutKind", { keyword: token.keyword });
        }
        break;
      }
    }
  }
}

function counterpartFix(
  token: Extract<Token, { type: "keyword" }>,
  types: readonly Kind[],
  queryLanguage: Language,
): Partial<Problem> {
  const counterparts = COUNTERPARTS[token.keyword];
  const counterpart = types
    .map((kind) => counterparts?.[kind])
    .find((name) => name !== undefined);
  if (counterpart === undefined) {
    return {};
  }
  const spelling = spell(
    keywordSpec(counterpart),
    keywordBySpelling(token.spelling)?.language ?? queryLanguage,
  );
  return {
    fix: {
      replacement: `${minus(token.negated)}${spelling}:${writeValue(token.value)}`,
    },
  };
}

/**
 * The language of a query: that of its first keyword spelled differently
 * in English and German, else German.
 */
export function language(tokens: readonly Token[]): Language {
  for (const token of tokens) {
    if (token.type === "keyword") {
      const found = keywordBySpelling(token.spelling)?.language;
      if (found !== undefined) {
        return found;
      }
    }
  }
  return "de";
}

/** A sort: value read as its field and direction, if it names a field. */
export function readSort(
  value: string,
): { field: SortField; direction?: SortDirection; language?: Language } | null {
  const whole = listed(SORT_FIELDS, value);
  if (whole !== null) {
    return {
      field: whole.value.value,
      ...(whole.language ? { language: whole.language } : {}),
    };
  }
  const folded = fold(value);
  for (const direction of SORT_DIRECTIONS) {
    for (const suffix of [direction.en, direction.de]) {
      if (folded.endsWith(`-${suffix}`)) {
        const field = listed(
          SORT_FIELDS,
          value.slice(0, value.length - suffix.length - 1),
        );
        if (field !== null) {
          return {
            field: field.value.value,
            direction: direction.value,
            ...(field.language ? { language: field.language } : {}),
          };
        }
      }
    }
  }
  return null;
}

function sortOf(
  items: readonly Item[],
  kinds: readonly Kind[],
  viewSorts: readonly SortField[] | undefined,
  problems: Problems,
): Sort | null {
  const sorts = items.flatMap((item) => (item.part === "sort" ? [item] : []));
  const [first, ...rest] = sorts;
  for (const duplicate of rest) {
    problems.add(duplicate.token, "duplicateSort", { keyword: "sort" });
  }
  if (first === undefined || kinds.length === 0) {
    return null;
  }
  const families = new Set(kinds.map((kind) => SORT_FAMILY[kind]));
  if (families.size > 1) {
    problems.add(first.token, "sortNeedsSingleKind", {
      keyword: "sort",
      kinds,
    });
    return null;
  }
  const kind = kinds[0] as Kind;
  const fields = sortFieldsFor(kind, viewSorts);
  const read = readSort(first.value);
  const field = fields.find((candidate) => candidate.value === read?.field);
  if (read === null || field === undefined) {
    const suffix = /-(asc|desc|auf|ab)$/iu.exec(first.value)?.[0] ?? "";
    const typedField = first.value.slice(0, first.value.length - suffix.length);
    const near = closest(fold(typedField), spellingsOf(fields), 1);
    const nearField = near === null ? null : listed(fields, near);
    problems.add(first.token, "unknownSortField", {
      keyword: "sort",
      kinds,
      ...(nearField === null
        ? {}
        : {
            fix: {
              replacement: `${minus(first.token.negated)}sort:${spell(nearField.value, nearField.language ?? "de")}${suffix}`,
            },
          }),
    });
    return null;
  }
  return { field: field.value, direction: read.direction ?? field.natural };
}
