import { describe, expect, it } from "vitest";
import {
  addable,
  memberChoices,
  participantItems,
  signUpOffer,
} from "./participation";

const bernd = { memberId: "m-1", name: "Bernd Bauer" };
const anton = { memberId: "m-2", name: "Anton Lehmann" };
const rene = { memberId: "m-3", name: "René Groß" };

const date = {
  id: "d-1",
  slug: "2027-05-15-125-stiftungsfest",
  date: "2027-05-15",
  name: "125. Stiftungsfest",
  startsAt: "2027-05-15T17:00:00Z",
  endsAt: "2027-05-15T21:59:59Z",
  timeZone: "Europe/Berlin",
  isAllDay: false,
  location: "",
  dressCode: "",
  host: null,
  isCancelled: false,
  participants: [bernd, anton],
  ownMemberId: "m-3",
  canManage: false,
};

describe("signUpOffer", () => {
  it("offers to sign up, or off to who takes part", () => {
    expect(signUpOffer(date)).toBe("sign-up");
    expect(signUpOffer({ ...date, ownMemberId: "m-1" })).toBe("sign-off");
  });

  it("allows only signing off when cancelled", () => {
    const cancelled = { ...date, isCancelled: true };
    expect(signUpOffer(cancelled)).toBe("none");
    expect(signUpOffer({ ...cancelled, ownMemberId: "m-1" })).toBe("sign-off");
  });

  it("offers nothing without a member", () => {
    expect(signUpOffer({ ...date, ownMemberId: null })).toBe("none");
  });

  it("offers signing up for a past date", () => {
    expect(
      signUpOffer({
        ...date,
        date: "2019-05-15",
        startsAt: "2019-05-15T17:00:00Z",
        endsAt: "2019-05-15T21:59:59Z",
      }),
    ).toBe("sign-up");
  });
});

describe("participantItems", () => {
  it("links names only for who may see members", () => {
    const hrefs = (href: ((id: string) => string) | null) =>
      participantItems(date, href).map((item) => item.href);
    expect(hrefs((id) => `/people/${id}`)).toEqual([
      "/people/m-1",
      "/people/m-2",
    ]);
    expect(hrefs(null)).toEqual([undefined, undefined]);
  });

  it("lets managers remove everyone but themselves", () => {
    const removable = (canManage: boolean) =>
      participantItems({ ...date, ownMemberId: "m-1", canManage }, null).map(
        (item) => [item.isOwn, item.isRemovable],
      );
    expect(removable(true)).toEqual([
      [true, false],
      [false, true],
    ]);
    expect(removable(false)).toEqual([
      [true, false],
      [false, false],
    ]);
  });
});

describe("memberChoices", () => {
  const names = (query: string) =>
    memberChoices([bernd, anton, rene], date, query).map((item) => item.name);

  it("finds every word in any order, ignoring case and accents", () => {
    expect(names("")).toHaveLength(3);
    expect(names(" gross rene ")).toEqual(["René Groß"]);
    expect(names("b")).toEqual(["Bernd Bauer"]);
    expect(names("bernd lehmann")).toEqual([]);
  });

  it("marks who already takes part", () => {
    expect(
      memberChoices([bernd, rene], date, "").map((item) => item.isParticipant),
    ).toEqual([true, false]);
  });
});

describe("addable", () => {
  it("leaves out who is gone or already takes part", () => {
    expect(addable(["m-3", "m-1", "m-9"], [bernd, anton, rene], date)).toEqual([
      "m-3",
    ]);
  });
});
