/**
 * How a modal appears: a dialog in the middle of the screen for short
 * tasks, an alert dialog in the middle that only its buttons or Escape
 * close, for confirmations, or a side panel along the end edge at the full
 * height of the screen, for longer forms, or media nearly as large as the
 * screen, for a picture looked at on its own.
 */
export type ModalPresentationRole = "dialog" | "alert" | "side-panel" | "media";
