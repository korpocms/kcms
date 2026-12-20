// Allowed: the storage module's internal unit owns browser storage.
export const browserStore = {
  read: (key: string) => localStorage.getItem(key),
  readSession: (key: string) => window.sessionStorage.getItem(key),
  database: () => globalThis.indexedDB,
};
