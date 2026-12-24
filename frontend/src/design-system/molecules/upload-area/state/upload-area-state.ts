/**
 * Whether a upload area takes files: enabled, or disabled where the user
 * may only read, such as where the user may only read.
 */
export type UploadAreaState = "enabled" | "disabled";

/**
 * How one upload stands: still sending, with the share of
 * its bytes sent from 0 to 1, done, or failed, each with a short text
 * that says so.
 */
export type UploadAreaUploadState =
  | { readonly kind: "sending"; readonly fraction: number }
  | { readonly kind: "done"; readonly text: string }
  | { readonly kind: "failed"; readonly text: string };
