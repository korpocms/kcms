// Forbidden: browser storage outside the storage module, also through
// window, globalThis, and a shorthand property.
export const useAlphaFilter = () => ({
  filter: localStorage.getItem("alpha-filter"),
  draft: window.sessionStorage.getItem("alpha-draft"),
  database: globalThis.indexedDB,
  stores: { localStorage },
});

// Allowed: a local name that only looks like the global, and a type.
export const useAlphaCache = (sessionStorage: Map<string, string>) =>
  sessionStorage.get("alpha");
export type AlphaStorage = typeof localStorage;
