import { describe, expect, it } from "vitest";
import type { ImportPreviewEntry } from "../../domain/public-api/organizations-facade";
import { changesAnything, fileOf, pickProblemOf } from "./import-flow";

const NOTHING: ImportPreviewEntry = {
  added: [],
  changed: [],
  takenOver: [],
  ambiguous: [],
  unchanged: 4,
  unknownColours: [],
  unresolved: [],
};
const ITEM = { key: "a", title: "KStV Askania", city: "Bonn" };

describe("the pick step's problem", () => {
  it("names a refused file with its place", () => {
    expect(
      pickProblemOf({
        kind: "invalidFile",
        reason: "duplicate-key",
        path: "organizations[2].key",
      }),
    ).toEqual({
      kind: "invalid",
      reason: "duplicate-key",
      path: "organizations[2].key",
    });
  });

  it("tells a failure", () => {
    expect(pickProblemOf({ kind: "timeout" })).toEqual({ kind: "failed" });
    expect(pickProblemOf({ kind: "unreachable" })).toEqual({ kind: "failed" });
  });

  it("tells nothing after a preview", () => {
    expect(pickProblemOf({ kind: "previewed", preview: NOTHING })).toEqual({
      kind: "none",
    });
  });
});

describe("whether the import changes anything", () => {
  it("is false while everything stays unchanged", () => {
    expect(changesAnything(NOTHING)).toBe(false);
  });

  it("is true with an entry added, changed, or taken over", () => {
    expect(changesAnything({ ...NOTHING, added: [ITEM] })).toBe(true);
    expect(
      changesAnything({
        ...NOTHING,
        changed: [{ ...ITEM, fields: ["phone"] }],
      }),
    ).toBe(true);
    expect(
      changesAnything({ ...NOTHING, takenOver: [{ ...ITEM, cleared: [] }] }),
    ).toBe(true);
  });
});

describe("the file", () => {
  it("is the first of those dropped", () => {
    const first = new File(["{}"], "a.json");
    expect(fileOf([first, new File(["{}"], "b.json")])).toBe(first);
    expect(fileOf([])).toBeUndefined();
  });
});
