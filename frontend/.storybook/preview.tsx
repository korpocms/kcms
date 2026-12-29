import { KcmsUiRoot } from "../src/design-system/root/kcms-ui-root.tsx";
import {
  type BrandName,
  brandRamps,
} from "../src/design-system/primitives/brand.ts";
import { brandVariables } from "../src/design-system/primitives/brand-variables.ts";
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
 * Each stacked copy holds its own fixed overlays, such as dialogs and
 * toasts, which would otherwise cover the viewport over the other copy.
 * Stories with the parameter overlay: true open a dialog over the page;
 * each copy is then as tall as the viewport, so the dialog has room.
 * The global brand, chosen in the toolbar or set by a story, gives both
 * copies the primary colour of an installation (ADR 034).
 */
const withThemes: Decorator = (Story, context) => {
  const brand = brandVariables(context.globals.brand as BrandName);
  if (isCapturedAtWidths(context.parameters.screenshot)) {
    const copy =
      context.parameters.overlay === true ? OVERLAY_COPY : STACKED_COPY;
    return (
      <div data-testid="kcms-story" style={brand}>
        <div data-testid="kcms-story-light" style={copy}>
          <KcmsUiRoot colorScheme="light" locale="de-DE">
            <Story />
          </KcmsUiRoot>
        </div>
        <div data-testid="kcms-story-dark" style={copy}>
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
      style={{ ...brand, display: "grid", gridTemplateColumns: "1fr 1fr" }}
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
 * A stacked copy that contains its fixed overlays: a transform makes it
 * their containing block. A 2D transform, because a 3D one forces a
 * compositing layer, which Chromium rasterises differently on x86 and ARM.
 */
const STACKED_COPY = { transform: "translate(0)" };

/**
 * A stacked copy as tall as the viewport, for a dialog over the page.
 */
const OVERLAY_COPY = { ...STACKED_COPY, minHeight: "100vh" };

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
  globalTypes: {
    brand: {
      description: "The primary colour of the installation",
      toolbar: {
        title: "Brand",
        icon: "paintbrush",
        items: Object.keys(brandRamps),
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { brand: "violet" satisfies BrandName },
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
