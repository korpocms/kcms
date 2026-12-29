import {
  type Block,
  type BlockType,
  type Field,
  type FieldValue,
  fieldIssue,
  imagePreviewUrl,
  type ListEntry,
  MAX_ALT_LENGTH,
  MAX_LINK_LABEL_LENGTH,
  type NamedValue,
  newEntry,
  type Page,
  MAX_SEO_LENGTHS,
  type RevisionProblem,
  type Seo,
  type SeoTextField,
  seoIssue,
  socialImageIssue,
  titleIssue,
} from "../../domain/public-api/website-facade";
import type {
  EditorChange,
  EditorField,
  ImageControl,
} from "../views/editor-field";
import type { EditorBlock } from "../views/page-editor-view";
import type { SeoForm, SeoText } from "../views/seo-fields";

/** The most options that a choice shows at once. */
const MOST_RADIOS = 5;

/** More than a row of the block list has room for. */
const MAX_SUMMARY_LENGTH = 200;

/**
 * The content being edited, on top of the revision it was read from. It
 * keeps that number while the page loads again in the background, so
 * saving over another editor's revision is refused.
 */
export type PageDraft = {
  readonly baseRevision: number;
  readonly title: string;
  readonly blocks: readonly Block[];
  readonly seo: Seo;
};

export function draftOf(page: Page): PageDraft {
  return {
    baseRevision: page.latestRevision,
    title: page.title,
    blocks: page.blocks,
    seo: page.seo,
  };
}

/** The draft with a block at another index. */
export function moved(draft: PageDraft, id: string, to: number): PageDraft {
  return { ...draft, blocks: movedTo(draft.blocks, id, to) };
}

function movedTo<Item extends { readonly id: string }>(
  items: readonly Item[],
  id: string,
  to: number,
): readonly Item[] {
  const item = items.find((entry) => entry.id === id);
  if (item === undefined) {
    return items;
  }
  const others = items.filter((entry) => entry.id !== id);
  return [...others.slice(0, to), item, ...others.slice(to)];
}

/**
 * The draft after a change to one field of a block. A change to a list
 * says what happens to its entries; addedId names one that is added.
 */
export function withChange(
  draft: PageDraft,
  types: readonly BlockType[],
  blockId: string,
  fieldName: string,
  change: EditorChange,
  addedId: string,
): PageDraft {
  const block = draft.blocks.find((entry) => entry.id === blockId);
  const field = types
    .find((entry) => entry.type === block?.type)
    ?.fields.find((entry) => entry.name === fieldName);
  const value = block?.values.find((entry) => entry.name === fieldName)?.value;
  return field === undefined || value === undefined
    ? draft
    : withValue(
        draft,
        blockId,
        fieldName,
        changed(field, value, change, addedId),
      );
}

function changed(
  field: Field,
  value: FieldValue,
  change: EditorChange,
  addedId: string,
): FieldValue {
  if (!("entries" in change)) {
    return change;
  }
  return field.kind === "list" && value.kind === "list"
    ? {
        ...value,
        entries: changedEntries(field, value.entries, change.entries, addedId),
      }
    : value;
}

function changedEntries(
  field: Extract<Field, { kind: "list" }>,
  entries: readonly ListEntry[],
  change: Extract<EditorChange, { kind: "list" }>["entries"],
  addedId: string,
): readonly ListEntry[] {
  switch (change.kind) {
    case "add":
      return [...entries, newEntry(addedId, field.fields)];
    case "move":
      return movedTo(entries, change.id, change.toIndex);
    case "remove":
      return entries.filter((entry) => entry.id !== change.id);
    case "change": {
      const changedField = field.fields.find(
        (entry) => entry.name === change.field,
      );
      return changedField === undefined
        ? entries
        : entries.map((entry) =>
            entry.id === change.id
              ? {
                  ...entry,
                  values: entry.values.map((named) =>
                    named.name === change.field
                      ? {
                          ...named,
                          value: changed(
                            changedField,
                            named.value,
                            change.change,
                            addedId,
                          ),
                        }
                      : named,
                  ),
                }
              : entry,
          );
    }
  }
}

/** The draft with another value in one field. */
export function withValue(
  draft: PageDraft,
  blockId: string,
  field: string,
  value: FieldValue,
): PageDraft {
  return {
    ...draft,
    blocks: draft.blocks.map((block) =>
      block.id === blockId
        ? {
            ...block,
            values: block.values.map((entry) =>
              entry.name === field ? { ...entry, value } : entry,
            ),
          }
        : block,
    ),
  };
}

/** Whether every value keeps the rules of its field, and no block is unknown. */
export function isValid(
  draft: PageDraft,
  types: readonly BlockType[],
): boolean {
  return (
    titleIssue(draft.title) === "none" &&
    Object.values(seoForm(draft.seo, true, []).texts).every(
      (text) => text.error === "none",
    ) &&
    socialImageIssue(draft.seo) === "none" &&
    editorBlocks(draft, types, true, []).every(
      (block) => block.kind === "known" && block.fields.every(hasNoError),
    )
  );
}

function hasNoError(field: EditorField): boolean {
  return (
    field.error === "none" &&
    (field.control.kind !== "list" ||
      field.control.entries.every((entry) => entry.fields.every(hasNoError)))
  );
}

/**
 * The blocks with the control of each field. Once checked, each field
 * shows what is wrong with its value, and always what the backend refused.
 */
export function editorBlocks(
  draft: PageDraft,
  types: readonly BlockType[],
  checked: boolean,
  refused: readonly RevisionProblem[],
): readonly EditorBlock[] {
  return draft.blocks.map((block, index): EditorBlock => {
    const position = index + 1;
    const type = types.find((entry) => entry.type === block.type);
    if (type === undefined) {
      return { kind: "unknown", id: block.id, position };
    }
    const problems = refused.filter(
      (problem) => "blockId" in problem && problem.blockId === block.id,
    );
    const isRefused = problems.some((problem) => problem.kind === "block");
    const fields = editorFields(
      type.fields,
      block.values,
      checked,
      problems.flatMap((problem) =>
        problem.kind === "field" ? [problem.path] : [],
      ),
    );
    return {
      kind: "known",
      id: block.id,
      position,
      label: type.label,
      summary: firstText(fields),
      check: isRefused || !fields.every(hasNoError) ? "flawed" : "fine",
      refused: isRefused ? "yes" : "no",
      fields,
    };
  });
}

/** The first text a visitor reads in the fields, on one line. */
function firstText(fields: readonly EditorField[]): string | undefined {
  for (const { control } of fields) {
    const text = textOf(control);
    if (text !== undefined) {
      return text;
    }
  }
  return undefined;
}

function textOf(control: EditorField["control"]): string | undefined {
  switch (control.kind) {
    case "text":
      return onOneLine(control.text);
    case "richText":
      return onOneLine(withoutMarks(control.text));
    case "list":
      return firstText(control.entries.flatMap((entry) => entry.fields));
    case "number":
    case "choice":
    case "image":
    case "link":
      return undefined;
  }
}

function onOneLine(text: string): string | undefined {
  const line = text.replace(/\s+/g, " ").trim().slice(0, MAX_SUMMARY_LENGTH);
  return line === "" ? undefined : line;
}

/** A rich text without the marks for lists, links, and emphasis. */
function withoutMarks(text: string): string {
  return text
    .replace(/^\s*(?:[-*]|#+|\d+\.)\s+/gm, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*+/g, "");
}

/** The fields for search engines, with errors as in editorBlocks. */
export function seoForm(
  seo: Seo,
  checked: boolean,
  refused: readonly RevisionProblem[],
): SeoForm {
  const text = (field: SeoTextField): SeoText => {
    const issue = checked ? seoIssue(seo, field) : "none";
    const isRefused = refused.some(
      (problem) => problem.kind === "seo" && problem.field === field,
    );
    return {
      text: seo[field],
      maxLength: MAX_SEO_LENGTHS[field],
      error: issue === "none" && isRefused ? "refused" : issue,
    };
  };
  const imageIssue = checked ? socialImageIssue(seo) : "none";
  const isImageRefused = refused.some(
    (problem) => problem.kind === "seo" && problem.field === "image",
  );
  return {
    image: imageControl(seo.image),
    imageError:
      imageIssue === "none" && isImageRefused ? "refused" : imageIssue,
    texts: {
      searchTitle: text("searchTitle"),
      description: text("description"),
      socialTitle: text("socialTitle"),
      socialDescription: text("socialDescription"),
    },
    indexing: seo.isIndexed ? "listed" : "hidden",
  };
}

/**
 * The fields of a block or of an entry of a list. The refused paths lead
 * from here to the values the backend refused.
 */
function editorFields(
  fields: readonly Field[],
  values: readonly NamedValue[],
  checked: boolean,
  refused: readonly (readonly string[])[],
): readonly EditorField[] {
  return fields.flatMap((field) => {
    const value = values.find((entry) => entry.name === field.name)?.value;
    const paths = refused
      .filter(([name]) => name === field.name)
      .map((path) => path.slice(1));
    const control =
      value === undefined ? null : controlOf(field, value, checked, paths);
    if (value === undefined || control === null) {
      return [];
    }
    const issue = checked ? fieldIssue(field, value) : "none";
    const isRefused = paths.some((path) => path.length === 0);
    return [
      {
        name: field.name,
        label: field.label,
        isRequired: field.isRequired,
        error: issue === "none" && isRefused ? "refused" : issue,
        control,
      },
    ];
  });
}

/** An image with its preview. */
function imageControl(value: Seo["image"]): ImageControl {
  return {
    ...value,
    preview:
      value.imageId === null
        ? { kind: "none" }
        : {
            kind: value.isDecorative ? "decorative" : "described",
            src: imagePreviewUrl(value.imageId),
          },
    maxLength: MAX_ALT_LENGTH,
  };
}

/** The control of a field with its value, or null if they do not match. */
function controlOf(
  field: Field,
  value: FieldValue,
  checked: boolean,
  refused: readonly (readonly string[])[],
): EditorField["control"] | null {
  switch (field.kind) {
    case "text":
    case "richText":
      return value.kind === "text"
        ? { kind: field.kind, text: value.text, maxLength: field.maxLength }
        : null;
    case "number":
      return value.kind === "number"
        ? { ...value, minimum: field.minimum, maximum: field.maximum }
        : null;
    case "choice":
      return value.kind === "choice"
        ? {
            ...value,
            options: field.options,
            appearance:
              field.options.length <= MOST_RADIOS ? "radios" : "select",
          }
        : null;
    case "image":
      return value.kind === "image" ? imageControl(value) : null;
    case "link":
      return value.kind === "link"
        ? {
            ...value,
            targets: field.isRequired
              ? ["page", "address"]
              : ["none", "page", "address"],
            maxLength: MAX_LINK_LABEL_LENGTH,
          }
        : null;
    case "list":
      return value.kind === "list"
        ? {
            kind: "list",
            entryLabel: field.entryLabel,
            minEntries: field.minEntries,
            maxEntries: field.maxEntries,
            addState:
              value.entries.length < field.maxEntries ? "enabled" : "disabled",
            entries: value.entries.map((entry) => ({
              id: entry.id,
              fields: editorFields(
                field.fields,
                entry.values,
                checked,
                refused
                  .filter(([id]) => id === entry.id)
                  .map((path) => path.slice(1)),
              ),
            })),
          }
        : null;
  }
}
