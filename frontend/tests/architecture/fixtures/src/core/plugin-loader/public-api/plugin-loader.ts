// Allowed: plugin-loader lists the plugin contract package.
import type { Plugin } from "@kcms/plugin-api";

export const pluginLoader = ({} as Plugin).name;
