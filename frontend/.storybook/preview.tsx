import { definePreview } from "@storybook/react-vite";
import addonDocs from "@storybook/addon-docs";
import "../src/app/presentation/style.css";

export default definePreview({
  addons: [addonDocs()],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
});
