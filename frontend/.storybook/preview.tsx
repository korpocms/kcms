import { KcmsUiRoot } from "../src/design-system/root/kcms-ui-root.tsx";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/react-vite";
import type { Decorator } from "@storybook/react-vite";

/**
 * Renders every story twice: in the light theme and in the dark theme, so
 * both are checked for accessibility and seen at once. Stories captured at
 * a list of widths, such as views, templates, and pages, show the two
 * copies stacked, each at the full width of the viewport, so each is laid
 * out at the width it is captured at; all other stories show them side by
 * side. The visual tests capture the element with the test ID kcms-story,
 * or for stacked copies each of kcms-story-light and kcms-story-dark: a
 * page fills the height of the viewport, so the second copy lies below it.
 */
const withThemes: Decorator = (Story, context) => {
  if (isCapturedAtWidths(context.parameters.screenshot)) {
    return (
      <div data-testid="kcms-story">
        <div data-testid="kcms-story-light">
          <KcmsUiRoot colorScheme="light" locale="de-DE">
            <Story />
          </KcmsUiRoot>
        </div>
        <div data-testid="kcms-story-dark">
          <KcmsUiRoot colorScheme="dark" locale="de-DE">
            <Story />
          </KcmsUiRoot>
        </div>
      </div>
    );
  }
  return (
    <div
      data-testid="kcms-story"
      style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}
    >
      <KcmsUiRoot colorScheme="light" locale="de-DE">
        <div style={{ padding: "1rem" }}>
          <Story />
        </div>
      </KcmsUiRoot>
      <KcmsUiRoot colorScheme="dark" locale="de-DE">
        <div style={{ padding: "1rem" }}>
          <Story />
        </div>
      </KcmsUiRoot>
    </div>
  );
};

/**
 * Whether the story's screenshot parameter lists widths instead of
 * "natural".
 */
function isCapturedAtWidths(screenshot: unknown): boolean {
  return (
    typeof screenshot === "object" &&
    screenshot !== null &&
    "widths" in screenshot &&
    Array.isArray(screenshot.widths)
  );
}

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  decorators: [withThemes],
  parameters: {
    a11y: { test: "error" },
    // One screenshot at the natural size; views, pages, and templates
    // set { widths: [390, 1280] } and are captured per width and theme.
    // See .storybook/screenshots.ts.
    screenshot: { widths: "natural" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
});
