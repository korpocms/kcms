import { describe, expect, it } from "vitest";
import { chosenRecipients, NO_RECIPIENTS } from "./recipient-choice";

const composition = {
  statuses: [
    { id: "fux", name: "Fux", memberCount: 6 },
    { id: "bursch", name: "Bursch aktiv", memberCount: 17 },
    { id: "ah", name: "Alter Herr", memberCount: 52 },
  ],
  lists: [
    { id: "post", name: "Aktivenpost", description: null, memberCount: 40 },
    { id: "bier", name: "Bierkasse", description: null, memberCount: 90 },
  ],
};

describe("chosenRecipients", () => {
  it("starts with nobody", () => {
    expect(chosenRecipients(NO_RECIPIENTS, composition)).toEqual({
      kind: "none",
    });
  });

  it("adds up the chosen statuses in their order", () => {
    expect(
      chosenRecipients(
        { ...NO_RECIPIENTS, statusIds: ["ah", "bursch"] },
        composition,
      ),
    ).toEqual({
      kind: "statuses",
      count: 69,
      statusNames: ["Bursch aktiv", "Alter Herr"],
      recipients: { kind: "statuses", statusIds: ["bursch", "ah"] },
    });
  });

  it("counts only the choice of the shown mode and keeps the other", () => {
    const both = {
      mode: "list",
      statusIds: ["fux"],
      listId: "bier",
    } as const;
    expect(chosenRecipients(both, composition)).toEqual({
      kind: "list",
      count: 90,
      listName: "Bierkasse",
      recipients: { kind: "list", listId: "bier" },
    });
    expect(
      chosenRecipients({ ...both, mode: "statuses" }, composition),
    ).toMatchObject({ kind: "statuses", count: 6 });
    expect(chosenRecipients({ ...both, listId: null }, composition)).toEqual({
      kind: "none",
    });
  });

  it("drops what was deleted since it was chosen", () => {
    const gone = { statusIds: ["gone"], listId: "gone" };
    expect(
      chosenRecipients({ ...gone, mode: "statuses" }, composition),
    ).toEqual({ kind: "none" });
    expect(chosenRecipients({ ...gone, mode: "list" }, composition)).toEqual({
      kind: "none",
    });
  });
});
