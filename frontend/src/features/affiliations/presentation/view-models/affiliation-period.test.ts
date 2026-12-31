import { describe, expect, it } from "vitest";
import { semesterLabel } from "../../domain/model/semester";
import { affiliationPeriod } from "./affiliation-period";

const steps = [
  { semester: "2014W", title: "Rezeption", note: null },
  { semester: "2016S", title: "Burschung", note: null },
];

describe("affiliationPeriod", () => {
  it("begins with the first step and lasts", () => {
    expect(affiliationPeriod(steps, null, semesterLabel)).toEqual({
      kind: "since",
      semester: "WS 2014/15",
    });
  });

  it("reaches to the end", () => {
    expect(affiliationPeriod(steps, "2017S", semesterLabel)).toEqual({
      kind: "range",
      from: "WS 2014/15",
      to: "SoSe 2017",
    });
  });

  it("is within one semester if it began and ended in it", () => {
    expect(
      affiliationPeriod(steps.slice(0, 1), "2014W", semesterLabel),
    ).toEqual({
      kind: "within",
      semester: "WS 2014/15",
    });
  });

  it("only knows the end without steps", () => {
    expect(affiliationPeriod([], "2017S", semesterLabel)).toEqual({
      kind: "until",
      semester: "SoSe 2017",
    });
  });

  it("is unknown without steps and an end", () => {
    expect(affiliationPeriod([], null, semesterLabel)).toEqual({
      kind: "unknown",
    });
  });
});
