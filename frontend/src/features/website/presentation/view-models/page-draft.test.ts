import { describe, expect, it } from "vitest";
import type { BlockType, Page } from "../../domain/public-api/website-facade";
import {
  draftOf,
  editorBlocks,
  isValid,
  moved,
  seoForm,
  withValue,
} from "./page-draft";

const type: BlockType = {
  type: "core/text/v1",
  label: "Text",
  fields: [
    {
      kind: "richText",
      name: "text",
      label: "Text",
      isRequired: true,
      maxLength: 10,
    },
  ],
};
const text = (id: string, value: string) => ({
  id,
  type: type.type,
  values: [{ name: "text", value: { kind: "text", text: value } as const }],
});
const page: Page = {
  id: "p",
  slug: "haus",
  title: "Haus",
  isHomepage: false,
  latestRevision: 4,
  publishedRevision: 3,
  blocks: [text("a", "eins"), text("b", "zwei"), text("c", "drei")],
  blockTypes: [type],
  canPublish: true,
  seo: {
    searchTitle: "",
    description: "",
    socialTitle: "",
    socialDescription: "",
    isIndexed: true,
  },
};
const draft = draftOf(page);
const order = (moving: typeof draft) => moving.blocks.map((block) => block.id);

describe("a draft", () => {
  it("moves a block to its new index", () => {
    expect(order(moved(draft, "a", 1))).toEqual(["b", "a", "c"]);
    expect(order(moved(draft, "c", 0))).toEqual(["c", "a", "b"]);
    expect(order(moved(draft, "x", 0))).toEqual(["a", "b", "c"]);
  });

  it("shows what is wrong with a value once it is checked", () => {
    const empty = withValue(draft, "b", "text", { kind: "text", text: " " });
    const errors = (checked: boolean) =>
      editorBlocks(empty, [type], checked, [
        { kind: "field", blockId: "c", field: "text" },
        { kind: "block", blockId: "a" },
      ]).map((block) =>
        block.kind === "known"
          ? [block.refused, block.fields[0]?.error]
          : block.kind,
      );
    expect(errors(false)).toEqual([
      ["yes", "none"],
      ["no", "none"],
      ["no", "refused"],
    ]);
    expect(errors(true)[1]).toEqual(["no", "required"]);
    expect(isValid(draft, [type])).toBe(true);
    expect(isValid(empty, [type])).toBe(false);
  });

  it("cannot be saved with a block of an unknown type", () => {
    expect(isValid(draft, [])).toBe(false);
    expect(editorBlocks(draft, [], true, [])[0]).toEqual({
      kind: "unknown",
      id: "a",
    });
  });
});

it("shows which texts for search engines are too long", () => {
  const long = { ...draft.seo, description: "x".repeat(501) };
  const errors = (checked: boolean) =>
    Object.values(
      seoForm(long, checked, [{ kind: "seo", field: "searchTitle" }]).texts,
    ).map((text) => text.error);
  expect(errors(false)).toEqual(["refused", "none", "none", "none"]);
  expect(errors(true)).toEqual(["refused", "too-long", "none", "none"]);
  expect(isValid({ ...draft, seo: long }, [type])).toBe(false);
});
