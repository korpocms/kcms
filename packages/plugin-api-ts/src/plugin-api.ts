import type { ComponentType } from "react";

/**
 * The version of the plugin contract this package describes. The
 * Composer package kcms/plugin-api carries the same version (ADR 011).
 */
export const contractVersion = "0.1.0";

/**
 * The default export of a plugin bundle. The core calls it once for each
 * signed-in user, after the bundle loaded, and again after the next
 * login. It only records contributions through the registrar; it must
 * not render, call the API, or change global state.
 */
export type PluginRegister = (
  registrar: PluginRegistrar,
  host: PluginHost,
) => void;

/**
 * Records what a plugin adds to the app below /app/plugins/<id>/.
 * Navigation entries come from the plugin's backend, which filters them
 * by permission (ADR 011).
 */
export type PluginRegistrar = {
  /**
   * Registers the page shown at /app/plugins/<id><path>. path starts with
   * a slash; "/" is the plugin's start page, the target of a navigation
   * entry "/plugins/<id>". Paths match exactly; registering a path twice
   * keeps the last page. The page renders inside the app shell, below
   * its own error boundary.
   */
  route(path: string, page: ComponentType): void;
};

/**
 * The services of the core, already bound to the plugin and the signed-in
 * user. Plugins get nothing else from the core application (ADR 012).
 */
export type PluginHost = {
  /** The plugin ID, such as "example". */
  readonly pluginId: string;
  /** The client for the plugin's own operations. */
  readonly api: PluginApiClient;
  /** The signed-in user's permissions, for UI visibility only. */
  readonly permissions: PluginPermissions;
  /** Browser storage of the plugin for the signed-in user. */
  readonly storage: PluginStorage;
};

/**
 * Calls the plugin's operations below /api/plugins/<id>/, such as
 * "v1/notes.list", with the user's session.
 */
export type PluginApiClient = {
  /**
   * Sends body to POST /api/plugins/<id>/<operation> and returns the JSON
   * response. Rejects with a PluginApiProblem for an error response, and
   * with another Error when the API cannot be reached.
   */
  call<Response>(operation: string, body: object): Promise<Response>;
};

/**
 * An error response of the API in the problem details format (ADR 032):
 * the HTTP status and, for a business error (422), its code.
 */
export type PluginApiProblem = Error & {
  readonly status: number;
  readonly code: number | null;
};

/**
 * Whether the signed-in user holds a permission. It only decides what the
 * UI shows; the backend checks every operation itself (ADR 027).
 */
export type PluginPermissions = {
  has(permission: string): boolean;
};

/**
 * Browser storage for UI state only, such as filters or unsent drafts;
 * never business or personal data (ADR 012). The session store is cleared
 * when the tab closes, the local store at logout. Both are cleared when
 * the plugin is uninstalled. When the browser refuses storage, reads give
 * null and writes do nothing.
 */
export type PluginStorage = {
  readonly session: PluginStore;
  readonly local: PluginStore;
};

/**
 * Text values under keys of the plugin's choice.
 */
export type PluginStore = {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
};

/**
 * Types a plugin's register function and returns it unchanged, so a bundle
 * can write `export default definePlugin((registrar, host) => { … })`.
 */
export function definePlugin(register: PluginRegister): PluginRegister {
  return register;
}
