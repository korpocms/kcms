import type { QueryClient } from "@tanstack/react-query";

const clients = new WeakMap<object, QueryClient>();

/** Remembers the cache of TanStack Query that a ReadCache works on. */
export function rememberClient(cache: object, client: QueryClient): void {
  clients.set(cache, client);
}

/**
 * The cache of TanStack Query behind a ReadCache. It stays inside this
 * module, so nothing else depends on the library (ADR 037).
 */
export function clientBehind(cache: object): QueryClient {
  const client = clients.get(cache);
  if (client === undefined) {
    throw new Error("The cache was not made by createReadCache().");
  }
  return client;
}
