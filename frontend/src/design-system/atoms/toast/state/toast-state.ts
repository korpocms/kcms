/**
 * The toast a screen shows: none, or a short success message. The key
 * names one occurrence: a new key shows the toast again, even with the
 * same message, and the same key never shows it twice.
 */
export type ToastState =
  | { readonly status: "none" }
  | {
      readonly status: "shown";
      readonly key: string;
      readonly message: string;
    };
