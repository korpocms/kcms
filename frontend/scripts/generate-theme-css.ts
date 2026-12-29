/**
 * Writes the style sheet of every colour theme (ADR 034), removes those
 * without a brand, and writes the style sheet of the public pages
 * rendered by PHP. The files are committed, so an installation
 * never generates them; scripts/theme-css.test.ts fails while they are
 * not current.
 *
 * Usage: node scripts/generate-theme-css.ts
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PUBLIC_SITE_FILE, publicSiteCss } from "./public-site-css.ts";
import { THEME_DIRECTORY, themeFiles } from "./theme-css.ts";

const root = path.resolve(import.meta.dirname, "../..");
const directory = path.join(root, THEME_DIRECTORY);
const files = themeFiles();

mkdirSync(directory, { recursive: true });
for (const name of readdirSync(directory)) {
  if (!files.has(name)) {
    rmSync(path.join(directory, name));
    console.log(`removed: ${THEME_DIRECTORY}/${name}`);
  }
}
for (const [name, content] of files) {
  writeFileSync(path.join(directory, name), content);
  console.log(`wrote: ${THEME_DIRECTORY}/${name}`);
}

const publicSite = path.join(root, PUBLIC_SITE_FILE);
mkdirSync(path.dirname(publicSite), { recursive: true });
writeFileSync(publicSite, publicSiteCss());
console.log(`wrote: ${PUBLIC_SITE_FILE}`);
