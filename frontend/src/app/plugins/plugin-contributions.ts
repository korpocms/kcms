import type { ComponentType } from "react";
import {
  type LoadedPlugin,
  normalizedPath,
  type PluginLoader,
  type PluginLoaderServices,
  type PluginUser,
  createPluginLoader,
} from "../../core/plugin-loader/public-api/plugin-loader";
import type { PackagesFacade } from "../../features/packages/domain/public-api/packages-facade";

/**
 * What a plugin address below /plugins/<id> shows: a page the plugin
 * registered, or why there is none.
 */
export type PluginPageLookup =
  | { readonly kind: "page"; readonly page: ComponentType }
  | { readonly kind: "failed" }
  | { readonly kind: "needs-built-app" }
  | { readonly kind: "not-found" };

/**
 * What the enabled plugins add to the app for the signed-in user: their
 * navigation entries, with paths below /app, and their pages by the path
 * below /plugins/<id>, undefined for the start page.
 */
export type PluginContributions = {
  readonly navigation: readonly {
    readonly label: string;
    readonly path: string;
  }[];
  page(pluginId: string, path: string | undefined): PluginPageLookup;
};

/**
 * Loads the contributions of the enabled plugins for a user (ADR 012):
 * asks the backend for the plugins, then loads their bundles with the
 * core plugin loader, which builds each plugin's host from services.
 */
export function createPluginContributions(
  packages: PackagesFacade,
  services: PluginLoaderServices,
): (user: PluginUser) => Promise<PluginContributions> {
  const loader = createPluginLoader(services);
  return (user) => loadPluginContributions(packages, loader, user);
}

/**
 * If the backend cannot list the plugins, the app works without them; a
 * plugin that fails shows an error on its own pages.
 */
async function loadPluginContributions(
  packages: PackagesFacade,
  loader: PluginLoader,
  user: PluginUser,
): Promise<PluginContributions> {
  let plugins: Awaited<ReturnType<PackagesFacade["pluginFrontends"]>>;
  try {
    plugins = await packages.pluginFrontends();
  } catch (error) {
    console.error("The plugins could not be listed", error);
    return { navigation: [], page: () => ({ kind: "not-found" }) };
  }
  const loaded = new Map<string, LoadedPlugin>(
    (await loader.load(plugins, user)).map((plugin) => [plugin.id, plugin]),
  );
  return {
    navigation: plugins.flatMap((plugin) => plugin.navigation),
    page(pluginId, path) {
      const plugin = loaded.get(pluginId);
      if (plugin === undefined) {
        return { kind: "not-found" };
      }
      switch (plugin.kind) {
        case "registered": {
          const page = plugin.pages.get(normalizedPath(path ?? ""));
          return page === undefined
            ? { kind: "not-found" }
            : { kind: "page", page };
        }
        case "failed":
          return { kind: "failed" };
        case "needs-built-app":
          return { kind: "needs-built-app" };
        case "without-frontend":
          return { kind: "not-found" };
      }
    },
  };
}
