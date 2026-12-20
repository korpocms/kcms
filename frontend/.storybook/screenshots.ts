import type { TestContext } from "vitest";
import { expect } from "vitest";
import { page } from "vitest/browser";

/**
 * The widths a story is captured at: "natural" takes one screenshot at the
 * story's natural size; a list of widths takes one screenshot per width.
 * Views, pages, and templates use [390, 1280].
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
 * Compares the rendered story with its committed baselines: the element
 * with the test ID kcms-story, which the preview's decorator renders
 * around every story. Skips stories that already failed, so a broken
 * story reports its own error, not a screenshot diff.
 */
export async function captureScreenshots(
  context: StoryTestContext,
): Promise<void> {
  const story = context.story;
  if (story === undefined || context.task.result?.state === "fail") {
    return;
  }
  const widths = screenshotWidths(story.id, story.parameters.screenshot);
  await document.fonts.ready;
  const target = page.getByTestId("kcms-story");
  if (widths === "natural") {
    await expect.element(target).toMatchScreenshot(story.id);
    return;
  }
  for (const width of widths) {
    await page.viewport(width, VIEWPORT_HEIGHT);
    await expect.element(target).toMatchScreenshot(`${story.id}-${width}`);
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
