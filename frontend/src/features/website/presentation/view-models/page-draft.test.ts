import { describe, expect, it } from "vitest";
import {
  type BlockType,
  newBlock,
  type Page,
} from "../../domain/public-api/website-facade";
import type { EditorChange } from "../views/editor-field";
import {
  draftOf,
  editorBlocks,
  isValid,
  moved,
  seoForm,
  withChange,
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
    image: { kind: "image", imageId: null, alt: "", isDecorative: false },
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
        { kind: "field", blockId: "c", path: ["text"] },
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

  it("tells its blocks apart by their first text, on one line", () => {
    const summaryOf = (value: string) => {
      const [block] = editorBlocks(
        { ...draft, blocks: [text("a", value)] },
        [type],
        false,
        [],
      );
      return block?.kind === "known" ? block.summary : undefined;
    };
    expect(summaryOf("Erbaut **1901**\n\nim *Mai*")).toBe("Erbaut 1901 im Mai");
    expect(summaryOf("- Garten\n- [Kneipe](https://a.example)")).toBe(
      "Garten Kneipe",
    );
    expect(summaryOf(" \n ")).toBeUndefined();
  });

  it("marks a block with an error once it is checked", () => {
    const checkOf = (checked: boolean) =>
      editorBlocks(
        { ...draft, blocks: [text("a", ""), text("b", "zwei")] },
        [type],
        checked,
        [],
      ).map((block) => block.kind === "known" && block.check);
    expect(checkOf(false)).toEqual(["fine", "fine"]);
    expect(checkOf(true)).toEqual(["flawed", "fine"]);
  });

  it("cannot be saved with a block of an unknown type", () => {
    expect(isValid(draft, [])).toBe(false);
    expect(editorBlocks(draft, [], true, [])[0]).toEqual({
      kind: "unknown",
      id: "a",
      position: 1,
    });
  });
});

describe("a choice in a draft", () => {
  it("shows all options at once only if they are few", () => {
    const appearance = (count: number) => {
      const choice: BlockType = {
        type: "core/choice/v1",
        label: "Auswahl",
        fields: [
          {
            kind: "choice",
            name: "choice",
            label: "Auswahl",
            isRequired: true,
            options: Array.from({ length: count }, (_, index) => ({
              value: `${index}`,
              label: `${index}`,
            })),
          },
        ],
      };
      const [block] = editorBlocks(
        { ...draft, blocks: [newBlock("x", choice)] },
        [choice],
        false,
        [],
      );
      return block?.kind === "known" ? block.fields[0]?.control : null;
    };

    expect(appearance(5)).toMatchObject({ appearance: "radios" });
    expect(appearance(6)).toMatchObject({ appearance: "select" });
  });
});

describe("a list in a draft", () => {
  const cards: BlockType = {
    type: "core/image-cards/v1",
    label: "Bildkarten",
    fields: [
      {
        kind: "list",
        name: "cards",
        label: "Karten",
        isRequired: true,
        entryLabel: "Karte",
        minEntries: 1,
        maxEntries: 2,
        fields: [
          {
            kind: "text",
            name: "title",
            label: "Titel",
            isRequired: true,
            maxLength: 10,
          },
        ],
      },
    ],
  };
  const start = {
    baseRevision: 1,
    title: "Haus",
    seo: draft.seo,
    blocks: [newBlock("a", cards)],
  };
  const change = (
    current: typeof draft,
    entries: Extract<EditorChange, { kind: "list" }>["entries"],
  ) =>
    withChange(current, [cards], "a", "cards", { kind: "list", entries }, "n");
  const titled = (current: typeof draft, id: string, title: string) =>
    change(current, {
      kind: "change",
      id,
      field: "title",
      change: { kind: "text", text: title },
    });
  const list = (
    current: typeof draft,
    refused: Parameters<typeof editorBlocks>[3] = [],
  ) => {
    const [block] = editorBlocks(current, [cards], true, refused);
    const control = block?.kind === "known" ? block.fields[0]?.control : null;
    return control?.kind === "list" ? control : null;
  };

  it("starts with its fewest entries", () => {
    expect(list(start)?.entries.map((entry) => entry.id)).toEqual(["0"]);
    expect(isValid(start, [cards])).toBe(false);
    expect(isValid(titled(start, "0", "Eins"), [cards])).toBe(true);
  });

  it("adds, moves, and removes entries", () => {
    const two = titled(change(start, { kind: "add" }), "n", "Neu");
    expect(list(two)?.addState).toBe("disabled");
    const swapped = change(two, { kind: "move", id: "n", toIndex: 0 });
    expect(list(swapped)?.entries.map((entry) => entry.id)).toEqual(["n", "0"]);
    const one = change(swapped, { kind: "remove", id: "0" });
    expect(isValid(one, [cards])).toBe(true);
    const none = change(one, { kind: "remove", id: "n" });
    expect(editorBlocks(none, [cards], true, [])[0]).toMatchObject({
      fields: [{ error: "too-few" }],
    });
  });

  it("shows a refused value at its entry", () => {
    const refused = list(titled(start, "0", "Eins"), [
      { kind: "field", blockId: "a", path: ["cards", "0", "title"] },
    ]);
    expect(refused?.entries[0]?.fields[0]?.error).toBe("refused");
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

it("asks for a description of the image of a shared link", () => {
  const seo = {
    ...draft.seo,
    image: { ...draft.seo.image, imageId: "i-1" },
  };
  expect(seoForm(seo, true, []).imageError).toBe("alt-missing");
  expect(isValid({ ...draft, seo }, [type])).toBe(false);
  const refused = seoForm(draft.seo, false, [{ kind: "seo", field: "image" }]);
  expect(refused.imageError).toBe("refused");
});
