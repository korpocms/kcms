/**
 * How one upload stands: waiting for its turn, sending, with the share of
 * its bytes sent from 0 to 1, done, or failed; all but sending with a
 * short text that says so.
 */
export type UploadListEntryState =
  | { readonly kind: "waiting"; readonly text: string }
  | { readonly kind: "sending"; readonly fraction: number }
  | { readonly kind: "done"; readonly text: string }
  | { readonly kind: "failed"; readonly text: string };
