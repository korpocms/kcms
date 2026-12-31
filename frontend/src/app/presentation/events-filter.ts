import { useSyncExternalStore } from "react";
import type { FurtherFilter } from "../../features/events/presentation/entry/occurrences-screen";

/**
 * Which dates the Veranstaltungen show, kept by the browser: the events,
 * the Chargiertermine, or all.
 */
export type EventsFilterStore = {
  get(): FurtherFilter;
  set(filter: FurtherFilter): void;
  subscribe(listener: () => void): () => void;
};

const filters: readonly FurtherFilter[] = ["all", "events", "further"];

/** The filter named by value, or all when it names none. */
export function parseEventsFilter(value: string | null): FurtherFilter {
  return filters.find((filter) => filter === value) ?? "all";
}

export function createEventsFilterStore(preference: {
  read(): string | null;
  write(value: string): void;
}): EventsFilterStore {
  let current = parseEventsFilter(preference.read());
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(filter) {
      current = filter;
      preference.write(filter);
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function useEventsFilter(store: EventsFilterStore): FurtherFilter {
  return useSyncExternalStore(store.subscribe, store.get);
}
