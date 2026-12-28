import { closest } from "./edit-distance";
import { fold } from "./fold";
import {
  ALL_KINDS,
  type DateBasis,
  type DateKeyword,
  type DateRelation,
  type Kind,
  type KeywordName,
  type Language,
  type SortDirection,
  type SortField,
  type ValueSuggestion,
  type ValueType,
} from "./model";

/**
 * One keyword of the language: its spellings, what it takes, and which
 * kinds understand it (PRD 011). Inference, validation, autocomplete, and
 * help are derived from this catalogue (ADR 042).
 */
export type KeywordSpec = {
  readonly name: KeywordName;
  readonly en: string;
  readonly de: string;
  readonly value: ValueType;
  /** The kinds that understand it; every kind for type and sort. */
  readonly kinds: readonly Kind[];
  /** For a date keyword, how it reads a date and what it compares. */
  readonly date?: {
    readonly relation: DateRelation;
    readonly basis: DateBasis;
  };
};

const ASSIGNMENTS: readonly Kind[] = ["charge", "office"];
const DATED: readonly Kind[] = ["semester", "charge", "office", "file"];

const RELATIONS: readonly { relation: DateRelation; de: string }[] = [
  { relation: "after", de: "nach" },
  { relation: "before", de: "vor" },
  { relation: "since", de: "ab" },
  { relation: "until", de: "bis" },
  { relation: "in", de: "in" },
];

function dateKeywords(): KeywordSpec[] {
  return RELATIONS.flatMap(({ relation, de }) => [
    {
      name: relation,
      en: relation,
      de,
      value: "date",
      kinds: DATED,
      date: { relation, basis: "date" },
    },
    {
      name: `changed-${relation}`,
      en: `changed-${relation}`,
      de: `geändert-${de}`,
      value: "date",
      kinds: ["file"],
      date: { relation, basis: "changed" },
    },
    {
      name: `ends-${relation}`,
      en: `ends-${relation}`,
      de: `endet-${de}`,
      value: "date",
      kinds: ["semester"],
      date: { relation, basis: "end" },
    },
  ]);
}

export const KEYWORDS: readonly KeywordSpec[] = [
  { name: "type", en: "type", de: "typ", value: "type", kinds: ALL_KINDS },
  {
    name: "status",
    en: "status",
    de: "status",
    value: "text",
    kinds: ["member"],
  },
  {
    name: "member",
    en: "member",
    de: "mitglied",
    value: "text",
    kinds: ASSIGNMENTS,
  },
  {
    name: "semester",
    en: "semester",
    de: "semester",
    value: "text",
    kinds: [...ASSIGNMENTS, "album"],
  },
  {
    name: "position",
    en: "position",
    de: "position",
    value: "text",
    kinds: ASSIGNMENTS,
  },
  {
    name: "charge",
    en: "charge",
    de: "charge",
    value: "text",
    kinds: ["charge"],
  },
  { name: "office", en: "office", de: "amt", value: "text", kinds: ["office"] },
  {
    name: "discharged",
    en: "discharged",
    de: "dechargiert",
    value: "yesNo",
    kinds: ["charge"],
  },
  {
    name: "folder",
    en: "folder",
    de: "ordner",
    value: "text",
    kinds: ["file"],
  },
  { name: "by", en: "by", de: "von", value: "text", kinds: ["file"] },
  {
    name: "changed-by",
    en: "changed-by",
    de: "geändert-von",
    value: "text",
    kinds: ["file"],
  },
  {
    name: "format",
    en: "format",
    de: "format",
    value: "format",
    kinds: ["file"],
  },
  {
    name: "period",
    en: "period",
    de: "zeitraum",
    value: "period",
    kinds: ["semester"],
  },
  {
    name: "group",
    en: "group",
    de: "gruppe",
    value: "group",
    kinds: ["member", "album"],
  },
  ...dateKeywords(),
  { name: "sort", en: "sort", de: "sort", value: "sort", kinds: ALL_KINDS },
];

const BY_SPELLING = new Map<string, { spec: KeywordSpec; language?: Language }>(
  KEYWORDS.flatMap((spec) =>
    spec.en === spec.de
      ? [[fold(spec.en), { spec }] as const]
      : [
          [fold(spec.en), { spec, language: "en" as const }] as const,
          [fold(spec.de), { spec, language: "de" as const }] as const,
        ],
  ),
);

/**
 * The keyword a spelling such as "Geändert-von" means, and its language
 * when the two languages spell it differently.
 */
export function keywordBySpelling(
  spelling: string,
): { spec: KeywordSpec; language?: Language } | null {
  return BY_SPELLING.get(fold(spelling)) ?? null;
}

/**
 * The keyword among specs whose spelling is closest to a folded word
 * that is no keyword, such as mitglied for "mitlgied", with that
 * spelling as written in the catalogue.
 */
export function closestSpelling(
  folded: string,
  specs: readonly KeywordSpec[],
): { spec: KeywordSpec; spelling: string } | null {
  const spellings = new Map<string, { spec: KeywordSpec; spelling: string }>();
  for (const spec of specs) {
    spellings.set(fold(spec.de), { spec, spelling: spec.de });
    spellings.set(fold(spec.en), { spec, spelling: spec.en });
  }
  const near = closest(folded, [...spellings.keys()]);
  return near === null ? null : (spellings.get(near) ?? null);
}

export function keywordSpec(name: KeywordName): KeywordSpec {
  const spec = KEYWORDS.find((candidate) => candidate.name === name);
  if (spec === undefined) {
    throw new Error(`The keyword ${name} is missing from the catalogue.`);
  }
  return spec;
}

export function isDateKeyword(name: KeywordName): name is DateKeyword {
  return keywordSpec(name).date !== undefined;
}

/** A value from a fixed list: its canonical form and its two spellings. */
type ListedValue = {
  readonly value: string;
  readonly en: string;
  readonly de: string;
};

/** The values of typ:, and the kinds each finds. */
export const TYPES: readonly (ListedValue & {
  readonly kinds: readonly Kind[];
})[] = [
  { value: "member", en: "member", de: "mitglied", kinds: ["member"] },
  { value: "semester", en: "semester", de: "semester", kinds: ["semester"] },
  { value: "position", en: "position", de: "position", kinds: ASSIGNMENTS },
  { value: "charge", en: "charge", de: "charge", kinds: ["charge"] },
  { value: "office", en: "office", de: "amt", kinds: ["office"] },
  { value: "file", en: "file", de: "datei", kinds: ["file"] },
];

/** dechargiert: yes, no, or open while the Convent has not decided. */
export const YES_NO: readonly ListedValue[] = [
  { value: "yes", en: "yes", de: "ja" },
  { value: "no", en: "no", de: "nein" },
  { value: "open", en: "open", de: "offen" },
];

/** status:keiner, members without a status. */
export const NO_STATUS: ListedValue = {
  value: "none",
  en: "none",
  de: "keiner",
};

/** heute, the only date word. */
export const TODAY: ListedValue = { value: "today", en: "today", de: "heute" };

/**
 * The periods of zeitraum:, each the end filter it stands for: laufend
 * for endet-ab:heute, vergangen for endet-vor:heute.
 */
/**
 * The groupings of gruppe:, a way a view shows its list, never a filter.
 * Each view names those it offers, the first its default.
 */
export const GROUPS: readonly ListedValue[] = [
  { value: "semester", en: "semester", de: "semester" },
  { value: "status", en: "status", de: "status" },
  { value: "none", en: "none", de: "keine" },
];

export const PERIODS: readonly (ListedValue & {
  readonly end: "ends-since" | "ends-before";
})[] = [
  { value: "upcoming", en: "upcoming", de: "laufend", end: "ends-since" },
  { value: "past", en: "past", de: "vergangen", end: "ends-before" },
];

/**
 * The groups of format:, by extension. The backend may also match a
 * group by the stored media type (PRD 011); the criteria carry the
 * extensions.
 */
export const FORMAT_GROUPS: readonly (ListedValue & {
  readonly extensions: readonly string[];
})[] = [
  {
    value: "image",
    en: "image",
    de: "bild",
    extensions: [
      "jpg",
      "jpeg",
      "png",
      "gif",
      "webp",
      "svg",
      "heic",
      "heif",
      "tif",
      "tiff",
      "bmp",
      "avif",
    ],
  },
  {
    value: "document",
    en: "document",
    de: "dokument",
    extensions: ["pdf", "doc", "docx", "odt", "rtf", "txt", "md", "pages"],
  },
  {
    value: "spreadsheet",
    en: "spreadsheet",
    de: "tabelle",
    extensions: ["xls", "xlsx", "ods", "csv", "numbers"],
  },
  {
    value: "presentation",
    en: "presentation",
    de: "präsentation",
    extensions: ["ppt", "pptx", "odp", "key"],
  },
  {
    value: "audio",
    en: "audio",
    de: "audio",
    extensions: ["mp3", "wav", "ogg", "oga", "m4a", "flac", "aac", "opus"],
  },
  {
    value: "video",
    en: "video",
    de: "video",
    extensions: ["mp4", "mov", "avi", "mkv", "webm", "m4v", "mpg", "mpeg"],
  },
  {
    value: "archive",
    en: "archive",
    de: "archiv",
    extensions: ["zip", "rar", "7z", "tar", "gz", "tgz", "bz2", "xz"],
  },
];

/**
 * The fields of sort:, the kinds sortable by each, and their natural
 * direction: names A to Z, dates newest first, sizes biggest first. A
 * local field is an order only a view keeps, in the browser, such as the
 * people page's first name: only views that list it in their sorts take
 * it, and it never reaches the API.
 */
export const SORT_FIELDS: readonly (ListedValue & {
  readonly value: SortField;
  readonly local?: boolean;
  readonly kinds: readonly Kind[];
  readonly natural: SortDirection;
})[] = [
  {
    value: "name",
    en: "name",
    de: "name",
    kinds: ["member", "file"],
    natural: "asc",
  },
  {
    value: "status",
    en: "status",
    de: "status",
    kinds: ["member"],
    natural: "asc",
  },
  {
    value: "start",
    en: "start",
    de: "start",
    kinds: ["semester"],
    natural: "desc",
  },
  {
    value: "semester",
    en: "semester",
    de: "semester",
    kinds: ASSIGNMENTS,
    natural: "desc",
  },
  {
    value: "position",
    en: "position",
    de: "position",
    kinds: ASSIGNMENTS,
    natural: "asc",
  },
  {
    value: "member",
    en: "member",
    de: "mitglied",
    kinds: ASSIGNMENTS,
    natural: "asc",
  },
  {
    value: "changed",
    en: "changed",
    de: "geändert",
    kinds: ["file"],
    natural: "desc",
  },
  {
    value: "changed-by",
    en: "changed-by",
    de: "geändert-von",
    kinds: ["file"],
    natural: "asc",
  },
  { value: "by", en: "by", de: "von", kinds: ["file"], natural: "asc" },
  { value: "size", en: "size", de: "größe", kinds: ["file"], natural: "desc" },
  {
    value: "uploaded",
    en: "uploaded",
    de: "hochgeladen",
    kinds: ["file"],
    natural: "desc",
  },
  {
    value: "first-name",
    en: "first-name",
    de: "vorname",
    kinds: ["member"],
    natural: "asc",
    local: true,
  },
  {
    value: "joined",
    en: "joined",
    de: "eintritt",
    kinds: ["member"],
    natural: "asc",
    local: true,
  },
];

/**
 * The sort fields of a kind in a scope: those a view lists in its sorts,
 * else every field of the kind that is not local.
 */
export function sortFieldsFor(
  kind: Kind,
  sorts?: readonly SortField[],
): typeof SORT_FIELDS {
  return SORT_FIELDS.filter(
    (field) =>
      field.kinds.includes(kind) &&
      (sorts === undefined
        ? field.local !== true
        : sorts.includes(field.value)),
  );
}

export const SORT_DIRECTIONS: readonly (ListedValue & {
  readonly value: SortDirection;
})[] = [
  { value: "asc", en: "asc", de: "auf" },
  { value: "desc", en: "desc", de: "ab" },
];

/**
 * The sort of each kind without sort:. Files also list folders first,
 * which the backend does.
 */
export const DEFAULT_SORTS: Readonly<
  Record<Kind, { field: SortField; direction: SortDirection }>
> = {
  member: { field: "name", direction: "asc" },
  semester: { field: "start", direction: "desc" },
  charge: { field: "semester", direction: "desc" },
  office: { field: "semester", direction: "desc" },
  file: { field: "name", direction: "asc" },
  album: { field: "start", direction: "desc" },
};

/** The listed value a typed value means, ignoring case and accents. */
export function listed<Value extends ListedValue>(
  values: readonly Value[],
  typed: string,
): { value: Value; language?: Language } | null {
  const folded = fold(typed);
  for (const value of values) {
    if (fold(value.en) === folded) {
      return { value, language: value.en === value.de ? undefined : "en" };
    }
    if (fold(value.de) === folded) {
      return { value, language: "de" };
    }
  }
  return null;
}

/** Every spelling of the listed values, folded, for typo fixes. */
export function spellingsOf(values: readonly ListedValue[]): string[] {
  return [
    ...new Set(values.flatMap((value) => [fold(value.en), fold(value.de)])),
  ];
}

/** A listed value spelled in a language. */
export function spell(value: ListedValue, language: Language): string {
  return language === "en" ? value.en : value.de;
}

/**
 * Kinds whose filter a filter maps to when the chosen type does not
 * understand it, such as von: for files instead of mitglied: (research
 * note, "Für Dateien: von:").
 */
export const COUNTERPARTS: Partial<
  Record<KeywordName, Partial<Record<Kind, KeywordName>>>
> = {
  member: { file: "by" },
  by: { charge: "member", office: "member" },
  "changed-by": { charge: "member", office: "member" },
};

/**
 * The kinds that each view fixes, the keywords each allows, and, where
 * they differ from its kinds', the fields it sorts by.
 */
export type ViewName =
  | "people"
  | "members"
  | "semesters"
  | "assignments"
  | "files"
  | "photos";

const DATE_KEYWORDS = RELATIONS.map(({ relation }) => relation);

export const VIEWS: Readonly<
  Record<
    ViewName,
    {
      types: readonly Kind[];
      allowed: readonly KeywordName[];
      sorts?: readonly SortField[];
      groups?: readonly string[];
    }
  >
> = {
  people: {
    types: ["member"],
    allowed: ["status", "sort", "group"],
    sorts: ["name", "first-name", "joined"],
    groups: ["status", "none"],
  },
  members: { types: ["member"], allowed: ["status", "sort"] },
  semesters: {
    types: ["semester"],
    allowed: [
      "period",
      ...DATE_KEYWORDS,
      ...DATE_KEYWORDS.map((relation) => `ends-${relation}` as const),
      "sort",
    ],
  },
  assignments: {
    types: ASSIGNMENTS,
    allowed: [
      "type",
      "member",
      "semester",
      "position",
      "charge",
      "office",
      "discharged",
      ...DATE_KEYWORDS,
      "sort",
    ],
  },
  photos: {
    types: ["album"],
    allowed: ["semester", "group"],
    groups: ["semester", "none"],
  },
  files: {
    types: ["file"],
    allowed: [
      "format",
      "by",
      "changed-by",
      ...DATE_KEYWORDS,
      ...DATE_KEYWORDS.map((relation) => `changed-${relation}` as const),
      "sort",
    ],
  },
};

export function valueSuggestionsOf(
  spec: KeywordSpec,
): ValueSuggestion[] | undefined {
  switch (spec.value) {
    case "type":
      return TYPES.map(({ value, en, de, kinds }) => ({
        value,
        en,
        de,
        kinds,
      }));
    case "yesNo":
      return YES_NO.map(({ value, en, de }) => ({ value, en, de }));
    case "period":
      return PERIODS.map(({ value, en, de }) => ({ value, en, de }));
    case "group":
      return GROUPS.map(({ value, en, de }) => ({ value, en, de }));
    case "format":
      return FORMAT_GROUPS.map(({ value, en, de, extensions }) => ({
        value,
        en,
        de,
        extensions,
      }));
    case "sort":
      return SORT_FIELDS.filter((field) => field.local !== true).map(
        ({ value, en, de, kinds }) => ({
          value,
          en,
          de,
          kinds,
        }),
      );
    case "date":
      return [{ ...TODAY }];
    case "text":
      return spec.name === "status" ? [{ ...NO_STATUS }] : undefined;
  }
}
