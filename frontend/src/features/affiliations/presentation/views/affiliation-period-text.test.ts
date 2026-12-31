import { describe, expect, it } from "vitest";
import { affiliationsMessages } from "../messages/affiliations-messages";
import { type AffiliationPeriod, periodText } from "./affiliation-period-text";

describe("periodText", () => {
  it.each<[AffiliationPeriod, string]>([
    [{ kind: "within", semester: "WS 2014/15" }, "WS 2014/15"],
    [{ kind: "unknown" }, ""],
    [{ kind: "since", semester: "WS 2014/15" }, "seit WS 2014/15"],
    [
      { kind: "range", from: "WS 2010/11", to: "SoSe 2013" },
      "WS 2010/11 – SoSe 2013",
    ],
    [{ kind: "until", semester: "SoSe 2013" }, "bis SoSe 2013"],
  ])("writes %o", (period, text) => {
    expect(periodText(period, affiliationsMessages["de-DE"])).toBe(text);
  });
});
