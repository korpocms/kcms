import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BLOCK_ICONS_FILE, blockIconsTemplate } from "./block-icons.ts";

describe("the icons of the public pages", () => {
  it("are current; otherwise run npm run icons:generate", () => {
    const file = path.resolve(import.meta.dirname, "../..", BLOCK_ICONS_FILE);

    expect(readFileSync(file, "utf8")).toBe(blockIconsTemplate());
  });

  it("carry the notice their licence asks for", () => {
    expect(blockIconsTemplate()).toContain("Lucide Icons and Contributors");
  });
});
