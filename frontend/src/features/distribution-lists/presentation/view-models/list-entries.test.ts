import { describe, expect, it, vi } from "vitest";
import type {
  ListDetailsEntry,
  ListEntryOutcome,
} from "../../domain/public-api/distribution-lists-facade";
import {
  addEach,
  addingOffer,
  foundCandidates,
  stillAddable,
} from "./list-entries";

const candidates = [
  { memberRef: "m-1", name: "Jörg Groß", statusName: "Alter Herr" },
  { memberRef: "m-2", name: "Karl Kunz", statusName: null },
];

const details: ListDetailsEntry = {
  list: {
    id: "l-1",
    name: "Bierkasse",
    description: null,
    hidden: false,
    memberCount: 0,
  },
  statusRules: [
    { statusId: "s-ah", name: "Alter Herr", rule: "by_hand" },
    { statusId: "s-fux", name: "Fux", rule: "always" },
  ],
  positionRules: [],
  positions: [],
  members: [],
  candidates,
};

describe("adding by hand", () => {
  it("is offered only with the permission and candidates", () => {
    expect(addingOffer(details, true)).toBe("offered");
    expect(addingOffer(details, false)).toBe("hidden");
  });

  it("says why there is nobody to add", () => {
    const nobody = { ...details, candidates: [] };
    expect(addingOffer(nobody, true)).toBe("nobody-with-rule");
    const added = {
      memberRef: "m-1",
      name: "Jörg Groß",
      statusName: "Alter Herr",
      reason: "by_hand" as const,
      subjectName: null,
    };
    expect(addingOffer({ ...nobody, members: [added] }, true)).toBe(
      "nobody-left",
    );
    const withoutRule = {
      ...nobody,
      statusRules: details.statusRules.slice(1),
    };
    expect(addingOffer(withoutRule, true)).toBe("no-rule");
    expect(
      addingOffer(
        {
          ...withoutRule,
          positionRules: [
            { positionId: "p-kw", name: "Kassenwart", rule: "by_hand" },
          ],
        },
        true,
      ),
    ).toBe("nobody-with-rule");
  });
});

describe("choosing the members", () => {
  it("finds every word of the query, ignoring case and accents", () => {
    const found = (query: string) =>
      foundCandidates(candidates, query).map(({ memberRef }) => memberRef);
    expect(found("")).toEqual(["m-1", "m-2"]);
    expect(found(" GROSS jorg ")).toEqual(["m-1"]);
    expect(found("Jörg Kunz")).toEqual([]);
  });

  it("drops the chosen who are no candidates any more", () => {
    expect(stillAddable(["m-2", "m-9"], candidates)).toEqual(["m-2"]);
  });
});

describe("adding several members", () => {
  const saved: ListEntryOutcome = { kind: "saved", details };

  it("adds one after the other and gives the last outcome", async () => {
    const last: ListEntryOutcome = { kind: "saved", details: { ...details } };
    const add = vi
      .fn<(memberId: string) => Promise<ListEntryOutcome>>()
      .mockResolvedValueOnce(saved)
      .mockResolvedValueOnce(last);
    await expect(addEach(["m-1", "m-2"], add)).resolves.toBe(last);
    expect(add.mock.calls).toEqual([["m-1"], ["m-2"]]);
  });

  it("stops at the first who is refused", async () => {
    const add = vi
      .fn<(memberId: string) => Promise<ListEntryOutcome>>()
      .mockResolvedValueOnce(saved)
      .mockResolvedValueOnce({ kind: "not-by-hand" });
    await expect(addEach(["m-1", "m-2", "m-3"], add)).resolves.toEqual({
      kind: "not-by-hand",
    });
    expect(add).toHaveBeenCalledTimes(2);
  });
});
