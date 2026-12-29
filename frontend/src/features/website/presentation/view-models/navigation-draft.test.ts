import { describe, expect, it } from "vitest";
import type { PageSummary } from "../../domain/public-api/website-facade";
import {
  type DraftEntry,
  movedEntry,
  navigationRows,
} from "./navigation-draft";

const page = (id: string, more: Partial<PageSummary> = {}): PageSummary => ({
  id,
  slug: id,
  title: id.toUpperCase(),
  isHomepage: false,
  latestRevision: 1,
  publishedRevision: 1,
  savedAt: new Date(0),
  ...more,
});

const entries: readonly DraftEntry[] = [
  { id: "1", label: "Start", target: { kind: "page", pageId: "start" } },
  { id: "2", label: "", target: { kind: "page", pageId: "haus" } },
  { id: "3", label: "Fort", target: { kind: "page", pageId: "fort" } },
  { id: "4", label: "Verband", target: { kind: "external", url: "x" } },
];

const pages = [
  page("start", { isHomepage: true }),
  page("haus", { publishedRevision: null }),
];

describe("the rows of the navigation", () => {
  it("tell where each entry leads", () => {
    expect(
      navigationRows(entries, pages, false, []).map((row) => row.target),
    ).toEqual([
      { kind: "published", title: "START", address: "/" },
      { kind: "draft", title: "HAUS", address: "/haus" },
      { kind: "missing" },
      { kind: "external", url: "x", urlError: "none" },
    ]);
  });

  it("show problems once checked, and refused parts always", () => {
    const errors = (checked: boolean) =>
      navigationRows(entries, pages, checked, [
        { index: 0, field: "label" },
      ]).map((row) => [
        row.labelError,
        row.target.kind === "external" ? row.target.urlError : null,
      ]);
    expect(errors(false)).toEqual([
      ["invalid", null],
      ["none", null],
      ["none", null],
      ["none", "none"],
    ]);
    expect(errors(true).slice(1)).toEqual([
      ["invalid", null],
      ["none", null],
      ["none", "invalid"],
    ]);
  });
});

it("moves an entry to its new index", () => {
  expect(movedEntry(entries, "1", 2).map((entry) => entry.id)).toEqual([
    "2",
    "3",
    "1",
    "4",
  ]);
  expect(movedEntry(entries, "9", 0)).toBe(entries);
});
