import { describe, expect, it } from "vitest";
import { NAME_LEVELS, resolve, WORD_LEVELS } from "./resolve";

const STATUSES = ["Fux", "Bursch", "Inaktiver Bursch", "Alter Herr"];
const names = (typed: string) =>
  resolve(typed, STATUSES, (name) => [name], NAME_LEVELS);

describe("resolve", () => {
  it("takes the first level that finds anything", () => {
    expect(names("bursch")).toEqual(["Bursch"]);
    expect(names("bur")).toEqual(["Bursch", "Inaktiver Bursch"]);
    expect(names("ursc")).toEqual(["Bursch", "Inaktiver Bursch"]);
    expect(names("Bursh")).toEqual(["Bursch", "Inaktiver Bursch"]);
    expect(names("Qwer")).toEqual([]);
  });

  it("skips the exact level for a *", () => {
    expect(names("*bursch")).toEqual(["Bursch", "Inaktiver Bursch"]);
    expect(names("a*")).toEqual(["Alter Herr"]);
    expect(names("*")).toEqual(STATUSES);
  });

  it("ignores case and accents", () => {
    expect(names("ALTER HERR")).toEqual(["Alter Herr"]);
  });

  it("takes fixed words only as written", () => {
    expect(resolve("bil", ["bild"], (word) => [word], WORD_LEVELS)).toEqual([]);
  });
});
