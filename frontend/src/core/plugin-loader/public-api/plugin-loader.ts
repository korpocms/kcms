import type {
  PluginHost,
  PluginRegister,
  PluginStorage,
} from "@kcms/plugin-api";
import type { ComponentType } from "react";
import type { RpcClient } from "../../network/public-api/rpc-client";
import { hasImportMap, importBundle } from "../internal/bundle-import";

/**
 * An enabled plugin as the backend describes it: its ID, version, and the
 * URL of its frontend entry module, or null if it has no frontend.
 */
export type PluginBundle = {
  readonly id: string;
  readonly version: string;
  readonly entry: string | null;
};

/**
 * The outcome of loading one plugin:
 * - registered: its bundle loaded and registered these pages, by path
 *   below /plugins/<id>.
 * - failed: its bundle could not be loaded or its register function
 *   threw; reason says why, for the log.
 * - needs-built-app: the page has no import map, as under the Vite dev
 *   server, so bundles cannot run.
 * - without-frontend: the plugin has no frontend bundle.
 */
export type LoadedPlugin =
  | {
      readonly kind: "registered";
      readonly id: string;
      readonly pages: ReadonlyMap<string, ComponentType>;
    }
  | { readonly kind: "failed"; readonly id: string; readonly reason: string }
  | { readonly kind: "needs-built-app"; readonly id: string }
  | { readonly kind: "without-frontend"; readonly id: string };

/**
 * The signed-in user the plugins are registered for: a stable key, which
 * scopes their browser storage, and the permission names, for UI
 * visibility only.
 */
export type PluginUser = {
  readonly key: string;
  readonly permissions: readonly string[];
};

/**
 * Loads plugin bundles and lets them register (ADR 012). A plugin that
 * fails is reported as failed; the others load regardless.
 */
export type PluginLoader = {
  load(
    bundles: readonly PluginBundle[],
    user: PluginUser,
  ): Promise<readonly LoadedPlugin[]>;
};

/**
 * What the loader builds each plugin's host from: the API client of the
 * installation and the plugin's browser storage for a user.
 */
export type PluginLoaderServices = {
  readonly rpc: RpcClient;
  readonly storage: (pluginId: string, userKey: string) => PluginStorage;
};

export function createPluginLoader(
  services: PluginLoaderServices,
  bundles: {
    readonly canLoad: () => boolean;
    readonly load: (url: string) => Promise<unknown>;
  } = { canLoad: hasImportMap, load: importBundle },
): PluginLoader {
  return {
    load(plugins, user) {
      const canLoad = bundles.canLoad();
      return Promise.all(
        plugins.map((plugin): Promise<LoadedPlugin> | LoadedPlugin => {
          if (plugin.entry === null) {
            return { kind: "without-frontend", id: plugin.id };
          }
          if (!canLoad) {
            return { kind: "needs-built-app", id: plugin.id };
          }
          return loadPlugin(plugin.id, plugin.entry, host(plugin.id, user));
        }),
      );
    },
  };

  async function loadPlugin(
    id: string,
    entry: string,
    pluginHost: PluginHost,
  ): Promise<LoadedPlugin> {
    try {
      const register = registerOf(await bundles.load(entry));
      const pages = new Map<string, ComponentType>();
      register(
        {
          route(path, page) {
            pages.set(normalizedPath(path), page);
          },
        },
        pluginHost,
      );
      return { kind: "registered", id, pages };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`Plugin ${id} failed to load from ${entry}: ${reason}`);
      return { kind: "failed", id, reason };
    }
  }

  function host(pluginId: string, user: PluginUser): PluginHost {
    const prefix = `plugins/${encodeURIComponent(pluginId)}/`;
    return {
      pluginId,
      api: {
        call<Response>(operation: string, body: object): Promise<Response> {
          if (operation.startsWith("/") || operation.includes("..")) {
            return Promise.reject(
              new Error(`"${operation}" is no operation of plugin ${pluginId}`),
            );
          }
          return services.rpc.call<Response>(prefix + operation, body);
        },
      },
      permissions: {
        has: (permission) => user.permissions.includes(permission),
      },
      storage: services.storage(pluginId, user.key),
    };
  }
}

/**
 * The path a page is registered and looked up under: with a leading
 * slash, without a trailing one, "/" for the start page.
 */
export function normalizedPath(path: string): string {
  const trimmed = path.replace(/^\/+|\/+$/g, "");
  return `/${trimmed}`;
}

function registerOf(module: unknown): PluginRegister {
  const register =
    typeof module === "object" && module !== null && "default" in module
      ? module.default
      : undefined;
  if (typeof register !== "function") {
    throw new Error("the bundle has no default export function register");
  }
  return register as PluginRegister;
}
