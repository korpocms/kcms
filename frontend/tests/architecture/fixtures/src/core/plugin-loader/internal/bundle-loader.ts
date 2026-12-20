// Allowed: the loader's internal unit refers to plugin modules.
import type { GalleryPlugin } from "@kcms-plugin/gallery";

export const bundleLoader = (plugin: GalleryPlugin) => plugin;
