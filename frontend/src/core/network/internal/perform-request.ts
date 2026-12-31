import type { RequestResult } from "../../result/public-api/request-result";
import type { RequestQueue } from "./request-queue";

/** One try of a request: its result and what the server said about it. */
export type Attempt<Data> = {
  readonly result: RequestResult<Data>;
  /** The server sent X-Is-Retryable: the request changed nothing. */
  readonly isMarkedRetryable: boolean;
};

export type RequestSettings = {
  readonly priority: number;
  /** An upload or a download. */
  readonly isTransfer: boolean;
  /** How often a failed request is sent again. */
  readonly retries: number;
  /** The time for an answer, from the slot on; undefined for no limit. */
  readonly timeoutSeconds: number | undefined;
  readonly signal?: AbortSignal | undefined;
  /** Whether an update pause is a result instead of a reason to wait. */
  readonly returnsUpdatePause?: boolean | undefined;
  /** Called when the queue lets the request start, before the first try. */
  readonly onStart?: (() => void) | undefined;
};

/**
 * Sends a request through the queue until it has a result that is not
 * worth another try. send makes one try and rejects when no answer
 * arrives or its signal aborts. Never rejects itself.
 */
export type PerformRequest = <Data>(
  settings: RequestSettings,
  send: (signal: AbortSignal) => Promise<Attempt<Data>>,
) => Promise<RequestResult<Data>>;

const SERVICE_UNAVAILABLE = 503;
/** Request timeout, throttled, and a gateway or server out of capacity. */
const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([
  408, 429, 502, 503, 504,
]);

const BACKOFF_MILLISECONDS = 500;
const JITTER_MILLISECONDS = 100;
/** A longer Retry-After is not worth keeping the user waiting for. */
const LONGEST_RETRY_AFTER_SECONDS = 10;

/** The pause of an update is short, typically seconds (ADR 018). */
const MAXIMUM_PAUSES = 5;
const LONGEST_PAUSE_SECONDS = 10;

/**
 * random returns a number from 0 up to 1, like Math.random. It spreads
 * the retries of many clients.
 */
export function createPerformRequest(
  queue: RequestQueue,
  random: () => number,
): PerformRequest {
  return async (settings, send) => {
    const { signal, priority, isTransfer } = settings;
    let retries = 0;
    let pauses = 0;
    let hasStarted = false;
    for (;;) {
      const attempt = await queue.run(
        { priority, isTransfer, signal },
        async () => {
          if (!hasStarted) {
            hasStarted = true;
            settings.onStart?.();
          }
          return attemptWithin(settings.timeoutSeconds, signal, send);
        },
      );
      if (attempt === null) {
        return { kind: "cancelled" };
      }
      let delay: number;
      const pauseSeconds = updatePauseSeconds(attempt.result);
      if (pauseSeconds !== null) {
        // The installation is paused for an update and has not handled the
        // request, so sending it again is always safe (ADR 018).
        if (settings.returnsUpdatePause === true || pauses >= MAXIMUM_PAUSES) {
          return attempt.result;
        }
        pauses++;
        delay = Math.min(pauseSeconds, LONGEST_PAUSE_SECONDS) * 1000;
      } else {
        if (retries >= settings.retries || !isWorthRetrying(attempt)) {
          return attempt.result;
        }
        delay =
          BACKOFF_MILLISECONDS * 2 ** retries + JITTER_MILLISECONDS * random();
        delay = Math.max(delay, retryAfterSeconds(attempt.result) * 1000);
        retries++;
      }
      // The slot is free during the delay, so others can use it.
      if (!(await waited(delay, signal))) {
        return { kind: "cancelled" };
      }
    }
  };
}

/**
 * One try that ends at the timeout or when the caller aborts, and tells
 * the two apart, also while the answer is still being read.
 */
async function attemptWithin<Data>(
  timeoutSeconds: number | undefined,
  signal: AbortSignal | undefined,
  send: (signal: AbortSignal) => Promise<Attempt<Data>>,
): Promise<Attempt<Data>> {
  const controller = new AbortController();
  let failure: "unreachable" | "timeout" | "cancelled" = "unreachable";
  const end = (reason: "timeout" | "cancelled") => {
    if (!controller.signal.aborted) {
      failure = reason;
      controller.abort();
    }
  };
  const cancel = () => end("cancelled");
  signal?.addEventListener("abort", cancel);
  const timer =
    timeoutSeconds === undefined
      ? undefined
      : setTimeout(() => end("timeout"), timeoutSeconds * 1000);
  try {
    return await send(controller.signal);
  } catch {
    return { result: { kind: failure }, isMarkedRetryable: false };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

/** The Retry-After of an update pause, or null for any other result. */
function updatePauseSeconds(result: RequestResult<unknown>): number | null {
  return result.kind === "serverError" && result.status === SERVICE_UNAVAILABLE
    ? result.retryAfterSeconds
    : null;
}

function isWorthRetrying({
  result,
  isMarkedRetryable,
}: Attempt<unknown>): boolean {
  switch (result.kind) {
    case "timeout":
    case "unreachable":
      return true;
    case "serverError":
      return (
        (isMarkedRetryable || RETRYABLE_STATUSES.has(result.status)) &&
        retryAfterSeconds(result) <= LONGEST_RETRY_AFTER_SECONDS
      );
    case "success":
    case "invalidResponse":
    case "cancelled":
      return false;
  }
}

function retryAfterSeconds(result: RequestResult<unknown>): number {
  return result.kind === "serverError" ? (result.retryAfterSeconds ?? 0) : 0;
}

/** Waits, and returns false as soon as the signal aborts. */
function waited(
  milliseconds: number,
  signal: AbortSignal | undefined,
): Promise<boolean> {
  if (signal?.aborted) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    const stop = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve(true);
    }, milliseconds);
    signal?.addEventListener("abort", stop, { once: true });
  });
}
