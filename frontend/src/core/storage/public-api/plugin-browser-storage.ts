import { type BrowserArea, browserArea } from "../internal/browser-area";

/**
 * Text values under keys of a plugin, in one browser storage area. When
 * the browser refuses storage, reads give null and writes do nothing.
 */
export type ScopedStore = {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
};

/**
 * The browser storage of plugins (ADR 012). Every key is namespaced by the
 * plugin and the user, so plugins cannot collide with each other or with
 * the core, and the data of one user is not read by the next.
 */
export type PluginBrowserStorage = {
  /**
   * The stores of a plugin for a user: the session store, which the
   * browser clears when the tab closes, and the local store, which lasts
   * until logout. user is any stable identifier of the user; it is
   * hashed, so it never appears in the keys.
   */
  scope(
    pluginId: string,
    user: string,
  ): { readonly session: ScopedStore; readonly local: ScopedStore };
  /** Deletes the data of every plugin, such as at logout. */
  clearAll(): void;
  /** Deletes the data of one plugin, such as when it is uninstalled. */
  clearPlugin(pluginId: string): void;
};

/** The prefix of every key of plugin data. */
const PREFIX = "kcms.plugin.";

export function createPluginBrowserStorage(
  areas: { readonly session: BrowserArea; readonly local: BrowserArea } = {
    session: browserArea("session"),
    local: browserArea("local"),
  },
): PluginBrowserStorage {
  const all = [areas.session, areas.local];
  return {
    scope(pluginId, user) {
      const prefix = `${pluginPrefix(pluginId)}${hash(user)}.`;
      return {
        session: scopedStore(areas.session, prefix),
        local: scopedStore(areas.local, prefix),
      };
    },
    clearAll() {
      for (const area of all) {
        area.removeAll(PREFIX);
      }
    },
    clearPlugin(pluginId) {
      for (const area of all) {
        area.removeAll(pluginPrefix(pluginId));
      }
    },
  };
}

function scopedStore(area: BrowserArea, prefix: string): ScopedStore {
  return {
    read: (key) => area.read(prefix + key),
    write: (key, value) => {
      area.write(prefix + key, value);
    },
    remove: (key) => {
      area.remove(prefix + key);
    },
  };
}

function pluginPrefix(pluginId: string): string {
  return `${PREFIX}${encodeURIComponent(pluginId)}.`;
}

/**
 * FNV-1a, 32 bits, as hex: short, stable, and keeps the e-mail address or
 * other identifier of the user out of the keys. It is a namespace, not a
 * secret.
 */
function hash(value: string): string {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  return (result >>> 0).toString(16).padStart(8, "0");
}
