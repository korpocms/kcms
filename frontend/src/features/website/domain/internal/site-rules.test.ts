import { describe, expect, it } from "vitest";
import { navigationProblems, trimmedEntry } from "./site-rules";

const external = (url: string, label = "Verband") => ({
  label,
  target: { kind: "external", url } as const,
});

describe("the entries of the navigation", () => {
  it("may lead to pages and https addresses", () => {
    expect(
      navigationProblems([
        { label: "Haus", target: { kind: "page", pageId: "p-1" } },
        external("https://verband.example"),
        external(" https://münchen.example:8443/ä?x=1#y "),
      ]),
    ).toEqual([]);
  });

  it("need a label and a safe address", () => {
    expect(
      navigationProblems([
        external("https://verband.example", " "),
        external("https://verband.example", "ä".repeat(101)),
        external("http://verband.example"),
        external("javascript:alert(1)"),
        external("https://name@verband.example"),
        external("https://verband.example/a b"),
        external("", ""),
      ]),
    ).toEqual([
      { index: 0, field: "label" },
      { index: 1, field: "label" },
      { index: 2, field: "target" },
      { index: 3, field: "target" },
      { index: 4, field: "target" },
      { index: 5, field: "target" },
      { index: 6, field: "label" },
      { index: 6, field: "target" },
    ]);
  });

  it("are saved without spaces around their texts", () => {
    expect(trimmedEntry(external(" https://a.example ", " A "))).toEqual(
      external("https://a.example", "A"),
    );
  });
});
