import { useSyncExternalStore } from "react";

/**
 * Whether an upload or a download keeps the user waiting, as the network
 * module says it (ADR 051).
 */
export type TransferNoticeStore = {
  isShown(): boolean;
  subscribe(listener: () => void): () => void;
};

export type TransferNoticeState = "shown" | "hidden";

/** Long enough to read the notice. */
const SHOWN_AT_LEAST_MILLISECONDS = 4000;

/**
 * The notice of source, which stays for a few seconds once it shows: the
 * requests of a page often wait only briefly, and it would flicker.
 */
export function createTransferNoticeStore(
  source: TransferNoticeStore,
): TransferNoticeStore {
  const listeners = new Set<() => void>();
  let isShown = false;
  let shownAt = 0;
  let hiding: ReturnType<typeof setTimeout> | undefined;

  function set(next: boolean): void {
    isShown = next;
    for (const listener of listeners) {
      listener();
    }
  }

  source.subscribe(() => {
    clearTimeout(hiding);
    if (!source.isShown()) {
      const remaining = shownAt + SHOWN_AT_LEAST_MILLISECONDS - Date.now();
      hiding = setTimeout(() => set(false), Math.max(0, remaining));
    } else if (!isShown) {
      shownAt = Date.now();
      set(true);
    }
  });

  return {
    isShown: () => isShown,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function useTransferNotice(
  store: TransferNoticeStore,
): TransferNoticeState {
  return useSyncExternalStore(store.subscribe, store.isShown)
    ? "shown"
    : "hidden";
}
