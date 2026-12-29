/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin";
import path from "node:path";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, "..");

/**
 * Screenshots of the stories are taken only with VISUAL=1, inside the
 * Playwright Docker image (npm run test:visual), so they render the same
 * locally and in CI. Baselines live in tests/screenshots, mirroring the
 * repository path of the stories file, so no image sits inside a package;
 * diffs go to test-results/screenshots.
 */
const visual = process.env.VISUAL === "1";

function screenshotPath(
  directory: string,
  data: {
    arg: string;
    ext: string;
    browserName: string;
    platform: string;
    root: string;
    testFileDirectory: string;
    testFileName: string;
  },
): string {
  return path.join(
    directory,
    path.relative(
      REPOSITORY_ROOT,
      path.resolve(data.root, data.testFileDirectory),
    ),
    data.testFileName,
    `${data.arg}-${data.browserName}-${data.platform}${data.ext}`,
  );
}

export default defineConfig({
  base: "/app/",
  plugins: [react(), vanillaExtractPlugin()],
  build: {
    outDir: "../public/app",
    emptyOutDir: true,
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
  },
  test: {
    projects: [
      {
        test: {
          name: "architecture",
          environment: "node",
          include: ["tests/architecture/**/*.test.ts"],
          // The fixture tree holds sample unit tests for the rules to read,
          // not tests to run.
          exclude: ["tests/architecture/fixtures/**"],
          // ArchUnitTS registers its matchers on the global expect on import.
          globals: true,
        },
      },
      {
        // Unit tests of plain TypeScript, such as the search query parser
        // and the generated theme files, next to the code they test.
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
        },
      },
      {
        extends: true,
        plugins: [
          // The plugin will run tests for the stories defined in your Storybook config
          // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
          storybookTest({
            configDir: path.join(import.meta.dirname, ".storybook"),
          }),
        ],
        test: {
          name: "storybook",
          setupFiles: visual ? ["./.storybook/vitest.setup.ts"] : [],
          // The Storybook plugin forbids file writes from the browser
          // unless they are allowed here; screenshots need them.
          api: { allowWrite: visual },
          browser: {
            enabled: true,
            headless: true,
            // Reduced motion skips the enter animations, which a slow CI
            // runner may still be playing when the screenshot is taken.
            provider: playwright({
              contextOptions: { reducedMotion: "reduce" },
            }),
            instances: [{ browser: "chromium" }],
            expect: {
              toMatchScreenshot: {
                // The default threshold of 0.1 misses a shift between
                // neighbouring primitive shades; 0.02 still catches it but
                // ignores the anti-aliasing noise between x86 CI and ARM
                // machines, a few colour units on glyph and border edges.
                comparatorName: "pixelmatch",
                comparatorOptions: { threshold: 0.02 },
                screenshotOptions: { animations: "disabled", caret: "hide" },
                resolveScreenshotPath: (data) =>
                  screenshotPath(
                    path.join(import.meta.dirname, "tests/screenshots"),
                    data,
                  ),
                resolveDiffPath: (data) =>
                  screenshotPath(
                    path.join(import.meta.dirname, "test-results/screenshots"),
                    data,
                  ),
              },
            },
          },
        },
      },
    ],
  },
});
