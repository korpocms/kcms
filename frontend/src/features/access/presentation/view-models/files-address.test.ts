import { describe, expect, it } from "vitest";
import { filesAddress } from "./files-address";

describe("filesAddress", () => {
  it("leads to the files of the host", () => {
    expect(filesAddress("verein.example")).toBe(
      "https://verein.example/dav/files/",
    );
  });

  it("keeps the port of the host", () => {
    expect(filesAddress("localhost:5173")).toBe(
      "https://localhost:5173/dav/files/",
    );
  });
});
