// Allowed: the loader's internal unit refers to plugin modules.
import type { GalleryPlugin } from "@kcms-plugin/gallery";

export const bundleLoader = (plugin: GalleryPlugin) => plugin;

// Allowed: the plugin loader loads plugin modules dynamically.
export const loadGallery = () => import("@kcms-plugin/gallery");

// Allowed: the plugin loader imports plugin bundle URLs known at runtime.
export const loadPluginBundle = (url: string) => import(url);
