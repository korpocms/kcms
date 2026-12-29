import {
  type Block,
  type BlockType,
  type Field,
  type FieldValue,
  fieldIssue,
  type Page,
  MAX_SEO_LENGTHS,
  type RevisionProblem,
  type Seo,
  type SeoTextField,
  seoIssue,
  titleIssue,
} from "../../domain/public-api/website-facade";
import type { EditorField } from "../views/block-field";
import type { EditorBlock } from "../views/page-editor-view";
import type { SeoForm, SeoText } from "../views/seo-fields";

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
  const block = draft.blocks.find((entry) => entry.id === id);
  if (block === undefined) {
    return draft;
  }
  const others = draft.blocks.filter((entry) => entry.id !== id);
  return {
    ...draft,
    blocks: [...others.slice(0, to), block, ...others.slice(to)],
  };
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
    editorBlocks(draft, types, true, []).every(
      (block) =>
        block.kind === "known" &&
        block.fields.every((field) => field.error === "none"),
    )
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
  return draft.blocks.map((block): EditorBlock => {
    const type = types.find((entry) => entry.type === block.type);
    if (type === undefined) {
      return { kind: "unknown", id: block.id };
    }
    const problems = refused.filter(
      (problem) => "blockId" in problem && problem.blockId === block.id,
    );
    return {
      kind: "known",
      id: block.id,
      label: type.label,
      refused: problems.some((problem) => problem.kind === "block")
        ? "yes"
        : "no",
      fields: type.fields.flatMap((field) => {
        const value = block.values.find((entry) => entry.name === field.name);
        if (value === undefined) {
          return [];
        }
        const issue = checked ? fieldIssue(field, value.value) : "none";
        const isRefused = problems.some(
          (problem) => problem.kind === "field" && problem.field === field.name,
        );
        return [
          {
            name: field.name,
            label: field.label,
            isRequired: field.isRequired,
            error: issue === "none" && isRefused ? "refused" : issue,
            control: controlOf(field, value.value),
          },
        ];
      }),
    };
  });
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
  return {
    texts: {
      searchTitle: text("searchTitle"),
      description: text("description"),
      socialTitle: text("socialTitle"),
      socialDescription: text("socialDescription"),
    },
    indexing: seo.isIndexed ? "listed" : "hidden",
  };
}

/** The control of a field with its value. */
function controlOf(field: Field, value: FieldValue): EditorField["control"] {
  switch (field.kind) {
    case "text":
    case "richText":
      return {
        kind: field.kind,
        text: value.kind === "text" ? value.text : "",
        maxLength: field.maxLength,
      };
    case "number":
      return {
        kind: "number",
        number: value.kind === "number" ? value.number : null,
        minimum: field.minimum,
        maximum: field.maximum,
      };
  }
}
