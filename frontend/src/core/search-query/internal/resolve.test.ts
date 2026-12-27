import { describe, expect, it } from "vitest";
import { NAME_LEVELS, resolve, WORD_LEVELS } from "./resolve";

const STATUSES = ["Fux", "Bursch", "Inaktiver Bursch", "Alter Herr"];
const names = (typed: string) =>
  resolve(typed, STATUSES, (name) => [name], NAME_LEVELS);

describe("resolve", () => {
  it("takes the exact name, else every name a prefix starts", () => {
    expect(names("bursch")).toEqual(["Bursch"]);
    expect(names("bur")).toEqual(["Bursch", "Inaktiver Bursch"]);
    expect(names("alt he")).toEqual(["Alter Herr"]);
  });

  it("never guesses or finds a name by its middle", () => {
    expect(names("Bursh")).toEqual([]);
    expect(names("ursc")).toEqual([]);
  });

  it("reads * as any letters over the whole name", () => {
    expect(names("*bursch")).toEqual(["Bursch", "Inaktiver Bursch"]);
    expect(names("bur*")).toEqual(["Bursch"]);
    expect(names("a*r")).toEqual(["Alter Herr"]);
    expect(names("*")).toEqual(STATUSES);
  });

  it("ignores case and accents", () => {
    expect(names("ALTER HERR")).toEqual(["Alter Herr"]);
  });

  it("takes fixed words only as written", () => {
    expect(resolve("bil", ["bild"], (word) => [word], WORD_LEVELS)).toEqual([]);
  });
});
