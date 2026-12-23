import { describe, expect, it } from "vitest";
import type { FoundMember } from "../../domain/public-api/members-facade";
import { foundMemberItems } from "./member-list";

const STATUSES = [{ id: "s-1", displayName: "Fux", sortOrder: 1 }];

function found(
  id: string,
  guessed: boolean,
  statusId: string | null = "s-1",
): FoundMember {
  return {
    id,
    firstName: "Domenik",
    lastName: "Weber",
    nickname: null,
    statusId,
    leftAt: null,
    diedAt: null,
    highlights: [[8, 13]],
    nicknameHighlights: [],
    guessed,
  };
}

describe("foundMemberItems", () => {
  it("marks guessed members as guesses", () => {
    const list = foundMemberItems(
      [found("m-1", false), found("m-2", true, null)],
      STATUSES,
    );

    expect(list).toEqual({
      members: [
        {
          id: "m-1",
          name: "Domenik Weber",
          highlights: [[8, 13]],
          isGuess: false,
          status: { kind: "status", name: "Fux" },
        },
        {
          id: "m-2",
          name: "Domenik Weber",
          highlights: [[8, 13]],
          isGuess: true,
          status: { kind: "none" },
        },
      ],
      guesses: "some",
    });
  });

  it("has no guesses when every member matched the words", () => {
    expect(foundMemberItems([found("m-1", false)], STATUSES).guesses).toBe(
      "none",
    );
    expect(foundMemberItems([], STATUSES).guesses).toBe("none");
  });
});
