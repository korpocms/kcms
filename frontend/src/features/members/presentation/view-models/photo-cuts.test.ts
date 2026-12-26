import { describe, expect, it } from "vitest";
import { blobOf } from "./photo-cuts";

describe("blobOf", () => {
  it("reads the type and bytes of a data URL", async () => {
    const blob = blobOf("data:image/png;base64,AAEC/w==");
    expect(blob.type).toBe("image/png");
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([
      0, 1, 2, 255,
    ]);
  });
});
