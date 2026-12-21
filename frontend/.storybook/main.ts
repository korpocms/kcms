import { defineMain } from "@storybook/react-vite/node";
import { SHARED_LIBRARIES_PLUGIN } from "../vite/shared-libraries.ts";

export default defineMain({
  stories: [
    "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)",
    "../../packages/ui/src/**/*.stories.@(ts|tsx)",
  ],
  addons: [
    "@storybook/addon-vitest",
    "@storybook/addon-docs",
    "@storybook/addon-a11y",
  ],
  framework: "@storybook/react-vite",
  // Storybook builds its own page, which loads no plugin bundles, so it
  // needs no shared library files or import map (ADR 012).
  viteFinal: (config) => ({
    ...config,
    plugins: config.plugins?.filter(
      (plugin) =>
        !(
          plugin !== null &&
          typeof plugin === "object" &&
          "name" in plugin &&
          plugin.name === SHARED_LIBRARIES_PLUGIN
        ),
    ),
  }),
});
