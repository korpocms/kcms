/**
 * How one upload stands: still sending, with the share of
 * its bytes sent from 0 to 1, done, or failed, each with a short text
 * that says so.
 */
export type UploadListEntryState =
  | { readonly kind: "sending"; readonly fraction: number }
  | { readonly kind: "done"; readonly text: string }
  | { readonly kind: "failed"; readonly text: string };
