import { describe, expect, it } from "vitest";
import { chunksToLoad } from "./use-month-range";

const chunks = Array.from({ length: 12 }, (_, index) => ({
  from: String(index),
  to: String(index + 1),
}));

const loaded = (centre: number, kept: readonly string[] = []) =>
  chunksToLoad(chunks, centre, new Set(kept)).map((chunk) => chunk.from);

describe("the chunks to load", () => {
  it("are those around the month in view, the closest first", () => {
    expect(loaded(5)).toEqual(["5", "4", "6", "3", "7", "2", "8"]);
    expect(loaded(0)).toEqual(["0", "1", "2", "3"]);
  });

  it("leave out those a jump skips, unless they have loaded", () => {
    expect(loaded(11, ["0"])).toEqual(["11", "10", "9", "8", "0"]);
  });
});
