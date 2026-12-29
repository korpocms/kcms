import { describe, expect, it } from "vitest";
import type { Field, Page } from "../model/pages";
import {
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
