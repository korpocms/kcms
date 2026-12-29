import type {
  Block,
  BlockType,
  Field,
  FieldValue,
  ImageValue,
  LinkValue,
  ListEntry,
  NamedValue,
  Page,
  PageSummary,
  Seo,
  SeoTextField,
} from "../model/pages";

/** The most characters of the title of a page, as the backend allows. */
export const MAX_TITLE_LENGTH = 200;

const MAX_SLUG_LENGTH = 100;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * What visitors see of a page: nothing yet, its latest revision, or an
 * older one.
 */
export type PageStatus = "draft" | "published" | "changed";

export function pageStatus(
  page: Pick<PageSummary, "latestRevision" | "publishedRevision">,
): PageStatus {
  if (page.publishedRevision === null) {
    return "draft";
  }
  return page.publishedRevision === page.latestRevision
    ? "published"
    : "changed";
}

export type TitleIssue = "none" | "required" | "too-long";

export function titleIssue(title: string): TitleIssue {
  return textIssue(title.trim(), true, MAX_TITLE_LENGTH);
}

/** The most characters of each text for search engines, as the backend allows. */
export const MAX_SEO_LENGTHS: Readonly<Record<SeoTextField, number>> = {
  searchTitle: 200,
  description: 500,
  socialTitle: 200,
  socialDescription: 500,
};

/** What is wrong with the image of a shared link. */
export function socialImageIssue(seo: Seo): FieldIssue {
  return imageIssue(seo.image, false);
}

/** What is wrong with a text for search engines or social networks. */
export function seoIssue(seo: Seo, field: SeoTextField): "none" | "too-long" {
  return textIssue(seo[field].trim(), false, MAX_SEO_LENGTHS[field]) === "none"
    ? "none"
    : "too-long";
}

/** The slug of a title (ADR 021), empty when no letter or digit is left. */
export function slugOf(title: string): string {
  return title
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-|-$/g, "");
}

/** Whether the backend accepts the form of a slug. */
export function isSlug(slug: string): boolean {
  return slug.length <= MAX_SLUG_LENGTH && SLUG.test(slug);
}

/** The value a field of a new block starts with. */
export function emptyValue(field: Field): FieldValue {
  switch (field.kind) {
    case "text":
    case "richText":
      return { kind: "text", text: "" };
    case "number":
      return { kind: "number", number: field.default };
    case "choice":
      return { kind: "choice", choice: field.options[0]?.value ?? "" };
    case "image":
      return { kind: "image", imageId: null, alt: "", isDecorative: false };
    case "link":
      return {
        kind: "link",
        label: "",
        target: field.isRequired
          ? { kind: "page", pageId: null }
          : { kind: "none" },
      };
    case "list":
      return {
        kind: "list",
        entries: Array.from({ length: field.minEntries }, (_, index) =>
          newEntry(String(index), field.fields),
        ),
      };
  }
}

/** An empty entry of a list with the fields. */
export function newEntry(id: string, fields: readonly Field[]): ListEntry {
  return { id, values: completedValues([], fields) };
}

/** The most characters of an alternative text, as the backend allows. */
export const MAX_ALT_LENGTH = 300;

/** The most characters of the label of a link, as the backend allows. */
export const MAX_LINK_LABEL_LENGTH = 100;

/** What LinkAddress in the backend accepts. */
const LINK_ADDRESS =
  /^(?:https:\/\/[a-z0-9\u0080-\uffff][^\s\\]*|mailto:[^\s@]+@[^\s@]+|tel:\+?[0-9][0-9()./-]*)$/i;

export type FieldIssue =
  | "none"
  | "required"
  | "too-long"
  | "out-of-range"
  | "alt-missing"
  | "label-missing"
  | "target-missing"
  | "address-invalid"
  | "too-few"
  | "too-many";

/** What is wrong with a value, as the backend checks it (ADR 023). */
export function fieldIssue(field: Field, value: FieldValue): FieldIssue {
  switch (value.kind) {
    case "text":
      return textIssue(
        value.text,
        field.isRequired,
        "maxLength" in field ? field.maxLength : null,
      );
    case "choice":
      return value.choice === "" ? "required" : "none";
    case "image":
      return imageIssue(value, field.isRequired);
    case "link":
      return linkIssue(value, field.isRequired);
    case "list":
      return field.kind === "list"
        ? listIssue(value.entries.length, field.minEntries, field.maxEntries)
        : "none";
    case "number":
      return field.kind === "number"
        ? numberIssue(value.number, field)
        : "none";
  }
}

function imageIssue(value: ImageValue, isRequired: boolean): FieldIssue {
  if (value.imageId === null) {
    return isRequired ? "required" : "none";
  }
  const alt = textIssue(value.alt, !value.isDecorative, MAX_ALT_LENGTH);
  return alt === "required" ? "alt-missing" : alt;
}

function linkIssue(value: LinkValue, isRequired: boolean): FieldIssue {
  const { target } = value;
  if (target.kind === "none") {
    return isRequired ? "required" : "none";
  }
  const label = textIssue(value.label, true, MAX_LINK_LABEL_LENGTH);
  if (label !== "none") {
    return label === "required" ? "label-missing" : label;
  }
  if (target.kind === "page") {
    return target.pageId === null ? "target-missing" : "none";
  }
  const url = target.url.trim();
  if (url === "") {
    return "target-missing";
  }
  return LINK_ADDRESS.test(url) ? "none" : "address-invalid";
}

function listIssue(count: number, min: number, max: number): FieldIssue {
  if (count < min) {
    return "too-few";
  }
  return count > max ? "too-many" : "none";
}

/** An empty block of a type. */
export function newBlock(id: string, type: BlockType): Block {
  return completed({ id, type: type.type, values: [] }, type);
}

/** The page with a value for every field of its blocks, in their order. */
export function withAllValues(page: Page): Page {
  return {
    ...page,
    blocks: page.blocks.map((block) => {
      const type = page.blockTypes.find((entry) => entry.type === block.type);
      return type === undefined ? block : completed(block, type);
    }),
  };
}

function completed(block: Block, type: BlockType): Block {
  return { ...block, values: completedValues(block.values, type.fields) };
}

function completedValues(
  values: readonly NamedValue[],
  fields: readonly Field[],
): readonly NamedValue[] {
  return fields.map((field) => ({
    name: field.name,
    value: completedValue(
      field,
      values.find((entry) => entry.name === field.name)?.value,
    ),
  }));
}

function completedValue(
  field: Field,
  value: FieldValue | undefined,
): FieldValue {
  if (value === undefined || (value.kind === "choice" && value.choice === "")) {
    return emptyValue(field);
  }
  return value.kind === "list" && field.kind === "list"
    ? {
        ...value,
        entries: value.entries.map((entry) => ({
          ...entry,
          values: completedValues(entry.values, field.fields),
        })),
      }
    : value;
}

function numberIssue(
  number: number | null,
  field: Extract<Field, { kind: "number" }>,
): "none" | "required" | "out-of-range" {
  if (number === null) {
    return field.isRequired ? "required" : "none";
  }
  return (field.minimum !== null && number < field.minimum) ||
    (field.maximum !== null && number > field.maximum)
    ? "out-of-range"
    : "none";
}

function textIssue(
  text: string,
  isRequired: boolean,
  maxLength: number | null,
): "none" | "required" | "too-long" {
  if (isRequired && text.trim() === "") {
    return "required";
  }
  // Characters, not UTF-16 code units, as the backend counts.
  return maxLength !== null && [...text].length > maxLength
    ? "too-long"
    : "none";
}
