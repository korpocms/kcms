import { describe, expect, it } from "vitest";
import { semesterLabel } from "../../domain/model/semester";
import { organizationMemberItem } from "./use-organization-members-view-model";

const anna = {
  memberId: "anna",
  name: "Anna Berg",
  steps: [
    { semester: "2014W", title: "Rezeption", note: null },
    { semester: "2019S", title: "Philistrierung", note: null },
  ],
  endedIn: null,
};

const item = (member: Parameters<typeof organizationMemberItem>[0]) =>
  organizationMemberItem(member, (id) => `/app/profile/${id}`, semesterLabel);

describe("organizationMemberItem", () => {
  it("shows the latest step and the time since the first", () => {
    expect(item(anna)).toEqual({
      memberId: "anna",
      name: "Anna Berg",
      href: "/app/profile/anna",
      standing: {
        kind: "current",
        step: "Philistrierung",
        period: { kind: "since", semester: "WS 2014/15" },
      },
    });
  });

  it("is former once the membership ended", () => {
    expect(item({ ...anna, endedIn: "2020S" }).standing).toEqual({
      kind: "former",
      period: { kind: "range", from: "WS 2014/15", to: "SoSe 2020" },
    });
    expect(item({ ...anna, steps: [], endedIn: "2020S" }).standing).toEqual({
      kind: "former",
      period: { kind: "until", semester: "SoSe 2020" },
    });
  });

  it("says nothing more about a membership without steps", () => {
    expect(item({ ...anna, steps: [] }).standing).toEqual({ kind: "unknown" });
  });
});
