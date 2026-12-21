/**
 * One of the browser's storage areas: the session area, which the browser
 * clears when the tab closes, or the local area, which persists.
 */
export type AreaKind = "session" | "local";

/**
 * A browser storage area that never throws. When the browser refuses
 * storage, such as in some private modes or when the quota is full, reads
 * give null and writes do nothing (ADR 012). This is the only place of the
 * frontend that uses browser storage (ARCH-13).
 */
export type BrowserArea = {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
  /** Removes every key that starts with prefix. */
  removeAll(prefix: string): void;
};

export function browserArea(kind: AreaKind): BrowserArea {
  return {
    read(key) {
      return attempt((storage) => storage.getItem(key), null);
    },
    write(key, value) {
      attempt((storage) => {
        storage.setItem(key, value);
      }, undefined);
    },
    remove(key) {
      attempt((storage) => {
        storage.removeItem(key);
      }, undefined);
    },
    removeAll(prefix) {
      attempt((storage) => {
        const keys: string[] = [];
        for (let index = 0; index < storage.length; index++) {
          const key = storage.key(index);
          if (key?.startsWith(prefix)) {
            keys.push(key);
          }
        }
        for (const key of keys) {
          storage.removeItem(key);
        }
      }, undefined);
    },
  };

  function attempt<Result>(
    action: (storage: Storage) => Result,
    fallback: Result,
  ): Result {
    try {
      // Reading the property itself throws when storage is disabled.
      const storage =
        kind === "session"
          ? globalThis.sessionStorage
          : globalThis.localStorage;
      return storage === undefined ? fallback : action(storage);
    } catch {
      return fallback;
    }
  }
}
