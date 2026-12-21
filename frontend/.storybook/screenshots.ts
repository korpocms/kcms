import type { TestContext } from "vitest";
import { expect } from "vitest";
import { page } from "vitest/browser";

/**
 * The widths a story is captured at: "natural" takes one screenshot at the
 * story's natural size, with both themes side by side; a list of widths
 * takes one screenshot per width and theme. Views, pages, and templates
 * use [390, 1280].
 */
export type ScreenshotWidths = "natural" | readonly (390 | 1280)[];

/**
 * The story parameter `screenshot`. The preview sets the default
 * `{ widths: "natural" }`.
 */
export type ScreenshotParameter = {
  readonly widths: ScreenshotWidths;
};

const VIEWPORT_HEIGHT = 900;

// Screens change too often during early development for pixel baselines
// to catch more than intended changes. From SCREENS_COMPARED_FROM on,
// every story is compared again, so the pause cannot be forgotten: CI
// fails until the screens have baselines or ADR 034 sets a new date.
const DESIGN_SYSTEM = "/src/design-system/";
const SCREENS_COMPARED_FROM = Date.parse("2027-01-01T00:00:00Z");

/**
 * The story the Storybook Vitest plugin ran in this test, which it stores
 * on the test context.
 */
type StoryTestContext = TestContext & {
  readonly story?: {
    readonly id: string;
    readonly parameters: Record<string, unknown>;
  };
};

/**
 * The themes the preview renders every story in.
 */
const THEMES = ["light", "dark"] as const;

/**
 * Compares the rendered story with its committed baselines. At its natural
 * size, that is the element with the test ID kcms-story, which the
 * preview's decorator renders around every story. At a list of widths, the
 * decorator stacks the two themes, each as tall as the viewport, so each
 * copy, kcms-story-light and kcms-story-dark, is captured on its own.
 * Skips stories that already failed, so a broken story reports its own
 * error, not a screenshot diff. Until 2027-01-01, only stories of the
 * design system are compared (ADR 034); feature and page stories still
 * run their play functions and axe.
 */
export async function captureScreenshots(
  context: StoryTestContext,
): Promise<void> {
  const story = context.story;
  if (
    story === undefined ||
    context.task.result?.state === "fail" ||
    (!context.task.file.filepath.includes(DESIGN_SYSTEM) &&
      Date.now() < SCREENS_COMPARED_FROM)
  ) {
    return;
  }
  const widths = screenshotWidths(story.id, story.parameters.screenshot);
  await document.fonts.ready;
  if (widths === "natural") {
    await expect
      .element(page.getByTestId("kcms-story"))
      .toMatchScreenshot(story.id);
    return;
  }
  for (const width of widths) {
    await page.viewport(width, VIEWPORT_HEIGHT);
    for (const theme of THEMES) {
      await expect
        .element(page.getByTestId(`kcms-story-${theme}`))
        .toMatchScreenshot(`${story.id}-${width}-${theme}`);
    }
  }
}

function screenshotWidths(storyId: string, value: unknown): ScreenshotWidths {
  const widths =
    typeof value === "object" && value !== null && "widths" in value
      ? value.widths
      : undefined;
  if (widths === "natural") {
    return widths;
  }
  if (
    Array.isArray(widths) &&
    widths.length > 0 &&
    widths.every((width) => width === 390 || width === 1280)
  ) {
    return widths;
  }
  throw new Error(
    `Story "${storyId}" sets parameters.screenshot.widths to ${JSON.stringify(widths)}; use "natural" or a list of 390 and 1280.`,
  );
}
