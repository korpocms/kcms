import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { brand } from "../src/design-system/primitives/brand.ts";
import { neutral } from "../src/design-system/primitives/neutral.ts";
import { PUBLIC_SITE_FILE, publicSiteCss } from "./public-site-css.ts";
import { THEME_DIRECTORY, themeCss, themeFiles } from "./theme-css.ts";

describe("the style sheets of the colour themes", () => {
  it("are current; otherwise run npm run theme:generate", () => {
    const directory = path.resolve(
      import.meta.dirname,
      "../..",
      THEME_DIRECTORY,
    );
    const committed = Object.fromEntries(
      readdirSync(directory).map((name) => [
        name,
        readFileSync(path.join(directory, name), "utf8"),
      ]),
    );

    expect(committed).toEqual(Object.fromEntries(themeFiles()));
  });

  it("set every step of the primary colour and of the grey", () => {
    const css = themeCss("green");

    expect(css).toContain("  --kcms-brand-50: #EEF6F1;\n");
    expect(css.match(/--kcms-brand-\d+: #[0-9A-F]{6};/g)).toHaveLength(11);
    expect(css.match(/--kcms-neutral-\d+: #[0-9A-F]{6};/g)).toHaveLength(15);
  });

  it("set the greys violet has without a style sheet", () => {
    const fallbacks = Object.values(neutral).flatMap((color) =>
      [...color.matchAll(/^var\((.+), (.+)\)$/g)].map(
        ([, variable, fallback]) => `  ${variable}: ${fallback};\n`,
      ),
    );

    expect(fallbacks).toHaveLength(15);
    expect(themeCss("violet")).toContain(fallbacks.join(""));
  });

  it("turn the grey towards the hue of the brand", () => {
    const [, red = "", green = "", blue = ""] =
      /--kcms-neutral-925: #(..)(..)(..);/.exec(themeCss("green")) ?? [];

    expect(green > red).toBe(true);
    expect(green > blue).toBe(true);
  });
});

describe("the style sheet of the public pages", () => {
  it("is current; otherwise run npm run theme:generate", () => {
    const file = path.resolve(import.meta.dirname, "../..", PUBLIC_SITE_FILE);

    expect(readFileSync(file, "utf8")).toBe(publicSiteCss());
  });

  it("takes the primary colour from the chosen brand in both themes", () => {
    const [light, dark] = publicSiteCss().split(
      "@media (prefers-color-scheme: dark)",
    );

    expect(light).toContain(`--kcms-color-primary: ${brand(700)};`);
    expect(dark).toContain(`--kcms-color-primary: ${brand(300)};`);
  });

  it("defines every variable it uses", () => {
    const css = publicSiteCss();
    const used = [...css.matchAll(/var\((--kcms-[a-z-]+)\)/g)].map(
      (match) => match[1],
    );

    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((name) => !css.includes(`  ${name}: `))).toEqual([]);
  });

  it("loads nothing else, such as a font", () => {
    expect(publicSiteCss()).not.toMatch(/url\(|@import|@font-face/);
  });
});
