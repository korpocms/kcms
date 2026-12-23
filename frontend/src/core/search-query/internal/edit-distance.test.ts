import { describe, expect, it } from "vitest";
import { allowedDistance, closest, editDistance } from "./edit-distance";

describe("editDistance", () => {
  it("counts a swap of neighbouring letters as one step", () => {
    expect(editDistance("mitlgied", "mitglied")).toBe(1);
  });

  it("counts insertions, deletions, and substitutions", () => {
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("ordner", "ordnr")).toBe(1);
    expect(editDistance("status", "statut")).toBe(1);
    expect(editDistance("kitten", "sitting")).toBe(3);
  });
});

describe("closest", () => {
  it("allows no typo up to 4 letters, one up to 8, two above", () => {
    expect(allowedDistance("vom")).toBe(0);
    expect(allowedDistance("mitlgied")).toBe(1);
    expect(allowedDistance("dechargert")).toBe(2);
  });

  it("finds the nearest candidate within the allowed distance", () => {
    expect(closest("mitlgied", ["member", "mitglied"])).toBe("mitglied");
    expect(closest("notiz", ["nach", "ordner"])).toBeNull();
    expect(closest("vom", ["von"])).toBeNull();
    expect(closest("dateii", ["datei"])).toBe("datei");
  });

  it("raises the allowed distance for short words on request", () => {
    expect(closest("amd", ["amt"], 1)).toBe("amt");
  });
});
