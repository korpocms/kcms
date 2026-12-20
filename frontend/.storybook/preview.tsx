import { KcmsUiRoot } from "@kcms/ui/root/kcms-ui-root.tsx";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/react-vite";
import type { Decorator } from "@storybook/react-vite";
import "../src/app/presentation/style.css";

/**
 * Renders every story twice, side by side: in the light theme and in the
 * dark theme, so both are checked for accessibility and seen at once.
 * Stories that render a whole page outside @kcms/ui opt out with the
 * parameter `themes: false`.
 */
const withThemes: Decorator = (Story, context) => {
  if (context.parameters.themes === false) {
    return <Story />;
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

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  decorators: [withThemes],
  parameters: {
    a11y: { test: "error" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
});
