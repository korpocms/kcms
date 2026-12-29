import type {
  Block,
  BlockType,
  Field,
  FieldValue,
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
  }
}

export type FieldIssue = "none" | "required" | "too-long" | "out-of-range";

/** What is wrong with a value, as the backend checks it (ADR 023). */
export function fieldIssue(field: Field, value: FieldValue): FieldIssue {
  switch (field.kind) {
    case "text":
    case "richText":
      return textIssue(
        value.kind === "text" ? value.text : "",
        field.isRequired,
        field.maxLength,
      );
    case "number":
      return numberIssue(value.kind === "number" ? value.number : null, field);
  }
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
  return {
    ...block,
    values: type.fields.map((field) => ({
      name: field.name,
      value:
        block.values.find((entry) => entry.name === field.name)?.value ??
        emptyValue(field),
    })),
  };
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
