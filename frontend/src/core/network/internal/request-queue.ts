/**
 * The requests of this browser tab, of which only a few run at once: a
 * shared host has few PHP processes for everyone (ADR 051).
 */
export type RequestQueue = {
  /**
   * Runs work once a slot is free and holds the slot until work settles.
   * The waiting request with the highest priority goes first, equal ones
   * in the order they came. Returns null without running work when the
   * signal aborts before that.
   */
  run<Result>(
    request: QueuedRequest,
    work: () => Promise<Result>,
  ): Promise<Result | null>;
  /**
   * Changes how many requests run at once. Running requests are never
   * interrupted; after a lower limit, their slots just stay unused.
   */
  setLimit(limit: number): void;
  /**
   * Whether an upload or a download keeps a request of priority Default
   * or higher waiting for more than a second. Others are meant to wait.
   */
  isBlockedByTransfer(): boolean;
  /** Calls listener whenever isBlockedByTransfer() changed. */
  subscribe(listener: () => void): () => void;
};

export type QueuedRequest = {
  readonly priority: number;
  /** An upload or a download, which can hold its slot for minutes. */
  readonly isTransfer: boolean;
  readonly signal?: AbortSignal | undefined;
};

type WaitingRequest = {
  readonly priority: number;
  readonly start: () => void;
  isOverdue: boolean;
};

/** RequestPriority.Default: below it are requests that may wait. */
const DEFAULT_PRIORITY = 0;

/** How long a request waits behind a transfer before it is worth a word. */
const OVERDUE_AFTER_MILLISECONDS = 1000;

export function createRequestQueue(initialLimit: number): RequestQueue {
  /** Sorted by priority, equal ones in the order they came. */
  const waiting: WaitingRequest[] = [];
  const listeners = new Set<() => void>();
  let limit = initialLimit;
  let running = 0;
  let runningTransfers = 0;
  let isBlocked = false;

  function startWaiting(): void {
    while (running < limit) {
      const next = waiting.shift();
      if (next === undefined) {
        break;
      }
      next.start();
    }
    updateBlocked();
  }

  function updateBlocked(): void {
    const blocked =
      runningTransfers > 0 && waiting.some((request) => request.isOverdue);
    if (blocked === isBlocked) {
      return;
    }
    isBlocked = blocked;
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function enqueue(request: WaitingRequest): void {
    const position = waiting.findIndex(
      (other) => other.priority < request.priority,
    );
    waiting.splice(position === -1 ? waiting.length : position, 0, request);
  }

  return {
    run<Result>(
      { priority, isTransfer, signal }: QueuedRequest,
      work: () => Promise<Result>,
    ): Promise<Result | null> {
      if (signal?.aborted) {
        return Promise.resolve(null);
      }
      return new Promise((resolve, reject) => {
        const stopWaiting = () => {
          clearTimeout(overdueTimer);
          signal?.removeEventListener("abort", leave);
        };
        const request: WaitingRequest = {
          priority,
          isOverdue: false,
          start: () => {
            stopWaiting();
            running++;
            runningTransfers += isTransfer ? 1 : 0;
            work()
              .finally(() => {
                running--;
                runningTransfers -= isTransfer ? 1 : 0;
                startWaiting();
              })
              .then(resolve, reject);
          },
        };
        const leave = () => {
          stopWaiting();
          waiting.splice(waiting.indexOf(request), 1);
          updateBlocked();
          resolve(null);
        };
        // Transfers and background requests are allowed to wait.
        const overdueTimer =
          priority < DEFAULT_PRIORITY
            ? undefined
            : setTimeout(() => {
                request.isOverdue = true;
                updateBlocked();
              }, OVERDUE_AFTER_MILLISECONDS);
        signal?.addEventListener("abort", leave);
        enqueue(request);
        startWaiting();
      });
    },
    setLimit(newLimit: number): void {
      limit = Math.max(1, newLimit);
      startWaiting();
    },
    isBlockedByTransfer: () => isBlocked,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
