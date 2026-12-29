import { describe, expect, it } from "vitest";
import type { Field, LinkTarget, Page } from "../model/pages";
import {
  emptyValue,
  fieldIssue,
  isSlug,
  newBlock,
  pageStatus,
  slugOf,
  titleIssue,
  withAllValues,
} from "./page-rules";

const title: Field = {
  kind: "text",
  name: "title",
  label: "Überschrift",
  isRequired: false,
  maxLength: 5,
};
const text: Field = {
  kind: "richText",
  name: "text",
  label: "Text",
  isRequired: true,
  maxLength: null,
};
const count: Field = {
  kind: "number",
  name: "count",
  label: "Anzahl",
  isRequired: true,
  minimum: 1,
  maximum: 20,
  default: 5,
};
const type = { type: "core/text/v1", label: "Text", fields: [title, text] };

describe("pageStatus", () => {
  it("compares the latest with the published revision", () => {
    expect(pageStatus({ latestRevision: 1, publishedRevision: null })).toBe(
      "draft",
    );
    expect(pageStatus({ latestRevision: 2, publishedRevision: 2 })).toBe(
      "published",
    );
    expect(pageStatus({ latestRevision: 3, publishedRevision: 2 })).toBe(
      "changed",
    );
  });
});

describe("slugOf", () => {
  it("makes an ASCII address from a title", () => {
    expect(slugOf("Über uns & unser Haus")).toBe("ueber-uns-unser-haus");
    expect(slugOf(" Große Kneipe: Café 2026! ")).toBe(
      "grosse-kneipe-cafe-2026",
    );
    expect(slugOf("…")).toBe("");
  });

  it("gives a valid slug for a long title", () => {
    expect(isSlug(slugOf(`${"a".repeat(99)} ${"b".repeat(50)}`))).toBe(true);
  });
});

describe("isSlug", () => {
  it("refuses what the backend refuses", () => {
    expect(["haus", "unser-haus-2"].every(isSlug)).toBe(true);
    for (const slug of ["", "Haus", "ü", "-a", "a-", "a--b", "a/b"]) {
      expect(isSlug(slug), slug).toBe(false);
    }
    expect(isSlug("a".repeat(101))).toBe(false);
  });
});

describe("values", () => {
  it("are checked by the rules of their field", () => {
    const value = (text: string) => ({ kind: "text", text }) as const;
    expect(fieldIssue(title, value(""))).toBe("none");
    expect(fieldIssue(title, value("😀😀😀😀😀"))).toBe("none");
    expect(fieldIssue(title, value("123456"))).toBe("too-long");
    expect(fieldIssue(text, value(" \n"))).toBe("required");
    expect(titleIssue(" ")).toBe("required");
  });

  it("of a number stay within its bounds", () => {
    const issue = (number: number | null) =>
      fieldIssue(count, { kind: "number", number });
    expect([1, 20].map(issue)).toEqual(["none", "none"]);
    expect([0, 21].map(issue)).toEqual(["out-of-range", "out-of-range"]);
    expect(issue(null)).toBe("required");
  });

  it("start with the default of a number", () => {
    expect(newBlock("b1", { ...type, fields: [count] }).values).toEqual([
      { name: "count", value: { kind: "number", number: 5 } },
    ]);
  });

  it("start with the default of a number inside a list", () => {
    const list: Field = {
      kind: "list",
      name: "rows",
      label: "Zeilen",
      isRequired: true,
      entryLabel: "Zeile",
      fields: [count],
      minEntries: 1,
      maxEntries: 3,
    };
    expect(emptyValue(list)).toEqual({
      kind: "list",
      entries: [
        {
          id: "0",
          values: [{ name: "count", value: { kind: "number", number: 5 } }],
        },
      ],
    });
  });

  it("exist for every field in the order of the type", () => {
    expect(newBlock("b1", type).values.map((entry) => entry.name)).toEqual([
      "title",
      "text",
    ]);
    const page: Page = {
      id: "p",
      slug: "haus",
      title: "Haus",
      isHomepage: false,
      latestRevision: 1,
      publishedRevision: null,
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
      blocks: [
        {
          id: "b1",
          type: type.type,
          values: [{ name: "text", value: { kind: "text", text: "x" } }],
        },
        { id: "b2", type: "publisher/unknown/v1", values: [] },
      ],
    };
    expect(withAllValues(page).blocks).toEqual([
      {
        id: "b1",
        type: type.type,
        values: [
          { name: "title", value: { kind: "text", text: "" } },
          { name: "text", value: { kind: "text", text: "x" } },
        ],
      },
      page.blocks[1],
    ]);
  });
});

const field = (kind: "image" | "link", isRequired: boolean): Field => ({
  kind,
  name: "f",
  label: "Feld",
  isRequired,
});

describe("an image", () => {
  const issue = (imageId: string | null, alt: string, isDecorative: boolean) =>
    fieldIssue(field("image", true), {
      kind: "image",
      imageId,
      alt,
      isDecorative,
    });

  it("needs a description unless it is decorative", () => {
    expect(issue(null, "", false)).toBe("required");
    expect(issue("i", " ", false)).toBe("alt-missing");
    expect(issue("i", "", true)).toBe("none");
    expect(issue("i", "Haus", false)).toBe("none");
    expect(issue("i", "x".repeat(301), false)).toBe("too-long");
  });
});

describe("a link", () => {
  const issue = (label: string, target: LinkTarget, isRequired = false) =>
    fieldIssue(field("link", isRequired), { kind: "link", label, target });

  it("needs a target and a label", () => {
    expect(issue("", { kind: "none" })).toBe("none");
    expect(issue("", { kind: "none" }, true)).toBe("required");
    expect(issue("", { kind: "page", pageId: "p" })).toBe("label-missing");
    expect(issue("Mehr", { kind: "page", pageId: null })).toBe(
      "target-missing",
    );
    expect(issue("Mehr", { kind: "page", pageId: "p" })).toBe("none");
  });

  it("leads only to safe addresses", () => {
    const address = (url: string) => issue("Mehr", { kind: "address", url });
    for (const url of [
      " https://verein.example/ü?a=b ",
      "mailto:info@verein.example",
      "tel:+49-30-1234",
    ]) {
      expect(address(url)).toBe("none");
    }
    for (const url of [
      "javascript:alert(1)",
      "http://verein.example",
      "verein.example",
      "/app/",
    ]) {
      expect(address(url)).toBe("address-invalid");
    }
    expect(address(" ")).toBe("target-missing");
  });
});
