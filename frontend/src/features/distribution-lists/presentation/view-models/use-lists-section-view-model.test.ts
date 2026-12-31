import { describe, expect, it } from "vitest";
import type { ReadState } from "../../../../core/query/public-api/read";
import type {
  ListsProfileEntry,
  ListsProfileResult,
  ProfileListEntry,
} from "../../domain/public-api/distribution-lists-facade";
import { noticeOf, sectionOf } from "./use-lists-section-view-model";

const list = (
  id: string,
  change: Partial<ProfileListEntry>,
): ProfileListEntry => ({
  id,
  name: id,
  description: null,
  on: false,
  control: "switch",
  reason: "rule",
  ...change,
});

const loaded = (
  profile: Partial<ListsProfileEntry>,
): ReadState<ListsProfileResult> => ({
  kind: "loaded",
  data: {
    kind: "visible",
    profile: { own: true, editable: true, lists: [], ...profile },
  },
  isRefreshing: false,
});

const lists = [
  list("immer", { on: true, control: "fixed", description: "Für alle." }),
  list("kasse", { control: "fixed", reason: "by_hand" }),
  list("hannover", {}),
];

const standings = (
  profile: Partial<ListsProfileEntry>,
  wishes: ReadonlyMap<string, boolean> = new Map(),
) => {
  const section = sectionOf(loaded(profile), wishes);
  return section.kind === "loaded"
    ? section.rows.map(({ standing }) => standing)
    : section.kind;
};

describe("the section", () => {
  it("has switches only where the rule and the permission allow them", () => {
    expect(standings({ lists })).toEqual([
      { kind: "text", text: "own-on" },
      { kind: "text", text: "own-off-by-hand" },
      { kind: "switch", isOn: false },
    ]);
    expect(standings({ lists, editable: false })).toEqual([
      { kind: "text", text: "own-on" },
      { kind: "text", text: "own-off-by-hand" },
      { kind: "text", text: "own-off" },
    ]);
  });

  it("does not address the reader on the profile of another member", () => {
    expect(standings({ lists, own: false, editable: false })).toEqual([
      { kind: "text", text: "other-on" },
      { kind: "text", text: "other-off-by-hand" },
      { kind: "text", text: "other-off" },
    ]);
  });

  it("shows what was clicked until the server confirms it", () => {
    const wishes = new Map([
      ["hannover", true],
      ["immer", false],
    ]);
    expect(standings({ lists }, wishes)).toEqual([
      { kind: "text", text: "own-on" },
      { kind: "text", text: "own-off-by-hand" },
      { kind: "switch", isOn: true },
    ]);
  });

  it("is hidden without lists or without the permission", () => {
    expect(standings({ lists: [] })).toBe("hidden");
    expect(
      sectionOf(
        { kind: "loaded", data: { kind: "hidden" }, isRefreshing: false },
        new Map(),
      ),
    ).toEqual({ kind: "hidden" });
  });
});

describe("a choice that was not saved", () => {
  it("says whether the rule changed or the request failed", () => {
    expect(noticeOf({ kind: "not-allowed" })).toBe("outdated");
    expect(noticeOf({ kind: "unknown-list" })).toBe("outdated");
    expect(noticeOf({ kind: "timeout" })).toBe("failed");
  });
});
