import {
  CancelledError,
  partialMatchKey,
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { type ReactElement, type ReactNode, useMemo } from "react";
import { clientBehind, rememberClient } from "../internal/client-behind";
import {
  queryOptionsOf,
  type Read,
  type ReadKey,
} from "../internal/read-options";

/** The loaded data of the app, which all hooks of this module share. */
export type ReadCache = {
  /**
   * The data of a read, from the cache or else loaded, for route loaders.
   * Rejects with the RequestFailure, so the route shows its error page.
   */
  load<Data>(read: Read<Data>): Promise<Data>;
  /** Replaces the data of a read, such as with the answer to a change. */
  set<Data>(read: Read<Data>, data: NoInfer<Data>): void;
  /**
   * Marks the data below a key as outdated and loads again what is shown,
   * also after a failure. Resolves once that is done, and never rejects.
   */
  invalidate(key: ReadKey): Promise<void>;
  /** Forgets all data, such as on signing out, but not that below except. */
  clear(except?: ReadKey): void;
};

/** Creates the cache; app/composition does so once. */
export function createReadCache(): ReadCache {
  return readCacheOn(new QueryClient());
}

/** Provides the cache to the hooks of this module below it. */
export function ReadCacheProvider(props: {
  cache: ReadCache;
  children: ReactNode;
}): ReactElement {
  return (
    <QueryClientProvider client={clientBehind(props.cache)}>
      {props.children}
    </QueryClientProvider>
  );
}

/** The cache of the surrounding ReadCacheProvider. */
export function useReadCache(): ReadCache {
  const client = useQueryClient();
  return useMemo(() => readCacheOn(client), [client]);
}

function readCacheOn(client: QueryClient): ReadCache {
  const cache: ReadCache = {
    async load<Data>(read: Read<Data>): Promise<Data> {
      for (;;) {
        try {
          return await client.ensureQueryData(queryOptionsOf(read));
        } catch (error) {
          // A component that shared the request went away and took it
          // along; the loader still needs the data.
          if (!(error instanceof CancelledError)) {
            throw error;
          }
        }
      }
    },
    set<Data>(read: Read<Data>, data: NoInfer<Data>): void {
      client.setQueryData<Data>(read.key, data as never);
    },
    invalidate: (key) => client.invalidateQueries({ queryKey: key }),
    clear: (except) => {
      if (except === undefined) {
        client.clear();
        return;
      }
      client.removeQueries({
        predicate: (query) => !partialMatchKey(query.queryKey, except),
      });
    },
  };
  rememberClient(cache, client);
  return cache;
}
