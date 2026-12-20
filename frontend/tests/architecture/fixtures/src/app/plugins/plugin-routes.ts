// Forbidden: plugin modules and files in the plugin directory.
import { galleryRoutes } from "@kcms-plugin/gallery";
import "../../../storage/plugins/gallery/entry.js";
import "/plugins/gallery/register.js";
// Allowed: the plugin contract package.
import type { Plugin } from "@kcms/plugin-api";

export const pluginRoutes = (plugin: Plugin) => [plugin.name, galleryRoutes];
