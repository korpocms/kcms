/**
 * Writes the template with the icons of the public pages (ADR 023). It is
 * committed, so an installation never generates it;
 * scripts/block-icons.test.ts fails while it is not current.
 *
 * Usage: node scripts/generate-block-icons.ts
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { BLOCK_ICONS_FILE, blockIconsTemplate } from "./block-icons.ts";

writeFileSync(
  path.resolve(import.meta.dirname, "../..", BLOCK_ICONS_FILE),
  blockIconsTemplate(),
);
console.log(`wrote: ${BLOCK_ICONS_FILE}`);
