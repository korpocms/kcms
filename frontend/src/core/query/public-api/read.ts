import type { PagedRead, Read, ReadKey } from "../internal/read-options";
import type {
  PagedReadState,
  ReadFailure,
  ReadState,
} from "../internal/read-state";

export type {
  PagedRead,
  PagedReadState,
  Read,
  ReadFailure,
  ReadKey,
  ReadState,
};

/**
 * Defines data to load once for every place that uses it: hooks, route
 * loaders, and changes of the cache.
 */
export function defineRead<Data>(read: Read<Data>): Read<Data> {
  return read;
}

/** Like defineRead(), for data that loads page by page. */
export function definePagedRead<Page, Position>(
  read: PagedRead<Page, Position>,
): PagedRead<Page, Position> {
  return read;
}

/**
 * The newest data of a read, also after a failed refresh, or undefined
 * while there is none. For data a page can do without; otherwise switch
 * over the kind of the state.
 */
export function latestData<Data>(state: ReadState<Data>): Data | undefined {
  switch (state.kind) {
    case "idle":
    case "loading":
      return undefined;
    case "failed":
      return state.previous;
    case "loaded":
      return state.data;
  }
}
