import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * A page in the list. Its latest revision is the draft; visitors see the
 * published revision, if there is one (ADR 022).
 */
export type PageSummary = {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly isHomepage: boolean;
  readonly latestRevision: number;
  readonly publishedRevision: number | null;
  readonly savedAt: Date;
};

/** The latest revision of a page with what its editor needs. */
export type Page = {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly isHomepage: boolean;
  readonly latestRevision: number;
  readonly publishedRevision: number | null;
  readonly blocks: readonly Block[];
  /** The block types the editor offers. */
  readonly blockTypes: readonly BlockType[];
  readonly canPublish: boolean;
  readonly seo: Seo;
};

/**
 * What a revision tells search engines and social networks. An empty
 * text is not set.
 */
export type Seo = {
  readonly searchTitle: string;
  readonly description: string;
  readonly socialTitle: string;
  readonly socialDescription: string;
  /** Whether search engines may list the page. */
  readonly isIndexed: boolean;
  /** The image of a shared link. */
  readonly image: ImageValue;
};

export type SeoTextField = Exclude<keyof Seo, "isIndexed" | "image">;

/** What the API declares about a type of block (ADR 023). */
export type BlockType = {
  readonly type: string;
  readonly label: string;
  readonly fields: readonly Field[];
};

type FieldOf<Kind extends string, Rules = unknown> = {
  readonly kind: Kind;
  readonly name: string;
  readonly label: string;
  readonly isRequired: boolean;
} & Rules;

type TextRules = { readonly maxLength: number | null };

type NumberRules = {
  readonly minimum: number | null;
  readonly maximum: number | null;
  /** The number a new block starts with. */
  readonly default: number | null;
};

/**
 * A field of a block type. The kind decides its rules, its value, and
 * the control that edits it, so a new kind is a new member here and an
 * arm in every switch over kind.
 */
export type Field =
  | FieldOf<"text", TextRules>
  | FieldOf<"richText", TextRules>
  | FieldOf<"number", NumberRules>
  | FieldOf<"image">
  | FieldOf<"choice", { readonly options: readonly ChoiceOption[] }>
  | FieldOf<"link">
  | FieldOf<"list", ListRules>;

/** One option of a choice; the first of a field is its default. */
export type ChoiceOption = { readonly value: string; readonly label: string };

type ListRules = {
  /** The name of one entry, such as "Bild". */
  readonly entryLabel: string;
  /** The fields of each entry. */
  readonly fields: readonly Field[];
  readonly minEntries: number;
  readonly maxEntries: number;
};

/** The value of a field. Fields of several kinds may share one. */
export type FieldValue =
  | { readonly kind: "text"; readonly text: string }
  /** Null while the input is empty. */
  | { readonly kind: "number"; readonly number: number | null }
  | { readonly kind: "choice"; readonly choice: string }
  | ImageValue
  | LinkValue
  | { readonly kind: "list"; readonly entries: readonly ListEntry[] };

/** An uploaded image; a decorative one needs no alternative text. */
export type ImageValue = {
  readonly kind: "image";
  readonly imageId: string | null;
  readonly alt: string;
  readonly isDecorative: boolean;
};

export type LinkValue = {
  readonly kind: "link";
  readonly label: string;
  readonly target: LinkTarget;
};

/** Where a link leads: nowhere, to a page of the website, or elsewhere. */
export type LinkTarget =
  | { readonly kind: "none" }
  | { readonly kind: "page"; readonly pageId: string | null }
  | { readonly kind: "address"; readonly url: string };

/** An entry of a list. Its ID exists only in the editor. */
export type ListEntry = {
  readonly id: string;
  readonly values: readonly NamedValue[];
};

export type NamedValue = {
  readonly name: string;
  readonly value: FieldValue;
};

/**
 * A block of a page, with one value for each field of its type in the
 * order of the fields. A block of an unknown type has none.
 */
export type Block = {
  readonly id: string;
  readonly type: string;
  readonly values: readonly NamedValue[];
};

export type NewPage = { readonly title: string; readonly slug: string };

/** The content to save on top of the revision it is based on. */
export type RevisionDraft = {
  readonly pageId: string;
  readonly baseRevision: number;
  readonly title: string;
  readonly blocks: readonly Block[];
  readonly seo: Seo;
};

/** A value or block the server refused. */
export type RevisionProblem =
  | { readonly kind: "title" }
  | { readonly kind: "seo"; readonly field: SeoTextField | "image" }
  | { readonly kind: "block"; readonly blockId: string }
  | {
      readonly kind: "field";
      readonly blockId: string;
      /**
       * The name of the field; for a value inside a list, then the ID of
       * the entry and the name of its field.
       */
      readonly path: readonly string[];
    }
  | { readonly kind: "other" };

export type CreatePageOutcome =
  | { readonly kind: "created"; readonly pageId: string }
  | { readonly kind: "slugTaken" }
  | { readonly kind: "slugReserved" }
  | {
      readonly kind: "rejected";
      readonly fields: readonly ("title" | "slug")[];
    }
  | RequestFailure;

export type SaveRevisionOutcome =
  | { readonly kind: "saved"; readonly latestRevision: number }
  /** Another revision was saved since; nothing was saved. */
  | { readonly kind: "outdated" }
  | {
      readonly kind: "rejected";
      readonly problems: readonly RevisionProblem[];
    }
  | { readonly kind: "unknownPage" }
  | RequestFailure;

/** What publishing or unpublishing came to. */
export type PublicationOutcome =
  | { readonly kind: "changed"; readonly publishedRevision: number | null }
  | { readonly kind: "unknownPage" }
  /** The homepage stays published. */
  | { readonly kind: "homepage" }
  | RequestFailure;

export type DeletePageOutcome =
  | { readonly kind: "deleted" }
  | { readonly kind: "unknownPage" }
  | { readonly kind: "stillPublished" }
  | { readonly kind: "homepage" }
  | RequestFailure;
