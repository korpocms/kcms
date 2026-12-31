import { describe, expect, it } from "vitest";
import {
  affiliationItem,
  offeredOrganizations,
} from "./use-affiliations-section-view-model";

const alania = { id: "o-1", name: "AV Alania Bonn", colours: null };
const kleeblatt = {
  id: "o-2",
  name: "Ortszirkel Kleeblatt Bonn",
  colours: null,
};
const membership = { id: "a-1", organization: alania };

describe("offeredOrganizations", () => {
  it("leaves out those the member already belongs to", () => {
    expect(offeredOrganizations([alania, kleeblatt], [membership])).toEqual([
      { id: "o-2", name: "Ortszirkel Kleeblatt Bonn" },
    ]);
  });
});

describe("affiliationItem", () => {
  it("shows the band and links to the page", () => {
    const mark = {
      kind: "band",
      href: "/app/organizations/alania",
      parts: [{ units: 27, colour: "#ffffff" }],
      text: "Weiß",
    } as const;
    expect(affiliationItem(membership, new Map([["o-1", mark]]))).toEqual({
      id: "a-1",
      name: "AV Alania Bonn",
      period: "",
      mark,
    });
  });

  it("is only the name without a mark", () => {
    expect(affiliationItem(membership, new Map())).toEqual({
      id: "a-1",
      name: "AV Alania Bonn",
      period: "",
      mark: { kind: "colourless" },
    });
  });
});
