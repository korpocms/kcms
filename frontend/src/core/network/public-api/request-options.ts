/**
 * Which waiting request goes next: the one with the highest number, equal
 * ones in the order they came (ADR 051). Other numbers work as well.
 */
export const RequestPriority = {
  Default: 0,
  /** Uploads and downloads, which hold their slot for long. */
  Transfer: -10,
  /** What the user is not waiting for, such as pictures in a list. */
  Background: -20,
} as const;

/** How one call of an operation differs from the usual. */
export type CallOptions = {
  /** Cancels the request, also while it waits. Only for reads. */
  readonly signal?: AbortSignal;
  /**
   * How often a request without a clear answer is sent again, 1 unless
   * set. 0 for operations that must not run twice.
   */
  readonly retries?: number;
  /** The time for an answer once the request is sent, 10 unless set. */
  readonly timeoutSeconds?: number;
  /** A RequestPriority, Default unless set. */
  readonly priority?: number;
  /**
   * Returns the 503 of an update pause at once instead of waiting for its
   * end, for a page that shows how the update goes (ADR 018).
   */
  readonly returnsUpdatePause?: boolean;
};

/** How one upload or download differs from the usual. */
export type TransferOptions = {
  /** Like the retries of a call. A retry sends the files again. */
  readonly retries?: number;
  /** The time for the whole transfer; no limit unless set. */
  readonly timeoutSeconds?: number;
  /** Called once the queue lets the transfer start. */
  readonly onStart?: () => void;
  /** Reports the bytes sent so far. A download does not call it. */
  readonly onProgress?: (sent: number, total: number) => void;
};

export const DEFAULT_RETRIES = 1;
export const DEFAULT_TIMEOUT_SECONDS = 10;
