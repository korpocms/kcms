import { describe, expect, it } from "vitest";
import { semesterLabel } from "../../domain/model/semester";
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
const membership = {
  id: "a-1",
  organization: alania,
  endedIn: null,
  steps: [],
};

describe("offeredOrganizations", () => {
  it("leaves out those the member already belongs to", () => {
    expect(
      offeredOrganizations([alania, kleeblatt], [membership], null),
    ).toEqual([{ id: "o-2", name: "Ortszirkel Kleeblatt Bonn" }]);
  });

  it("keeps the one of the membership that is changed", () => {
    const other = { ...membership, id: "a-2", organization: kleeblatt };
    expect(
      offeredOrganizations([alania, kleeblatt], [membership, other], other),
    ).toEqual([{ id: "o-2", name: "Ortszirkel Kleeblatt Bonn" }]);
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
    expect(
      affiliationItem(membership, new Map([["o-1", mark]]), semesterLabel),
    ).toEqual({
      id: "a-1",
      name: "AV Alania Bonn",
      period: { kind: "unknown" },
      status: "current",
      mark,
      steps: [],
    });
  });

  it("is only the name without a mark", () => {
    expect(affiliationItem(membership, new Map(), semesterLabel)).toEqual({
      id: "a-1",
      name: "AV Alania Bonn",
      period: { kind: "unknown" },
      status: "current",
      mark: { kind: "colourless" },
      steps: [],
    });
  });

  it("covers the time since its first step", () => {
    const item = affiliationItem(
      {
        ...membership,
        steps: [
          { semester: "2014W", title: "Rezeption", note: null },
          { semester: "2016S", title: "Burschung", note: "In Bonn" },
        ],
      },
      new Map(),
      semesterLabel,
    );
    expect(item.period).toEqual({ kind: "since", semester: "WS 2014/15" });
    expect(item.steps).toEqual([
      { semester: "WS 2014/15", title: "Rezeption", note: undefined },
      { semester: "SoSe 2016", title: "Burschung", note: "In Bonn" },
    ]);
  });

  it("is former once it ended", () => {
    const ended = { ...membership, endedIn: "2013S" };
    const steps = [{ semester: "2010W", title: "Rezeption", note: null }];
    expect(affiliationItem(ended, new Map(), semesterLabel)).toMatchObject({
      status: "former",
      period: { kind: "until", semester: "SoSe 2013" },
    });
    expect(
      affiliationItem({ ...ended, steps }, new Map(), semesterLabel).period,
    ).toEqual({ kind: "range", from: "WS 2010/11", to: "SoSe 2013" });
  });
});
