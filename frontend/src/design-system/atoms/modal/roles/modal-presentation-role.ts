/**
 * How a modal appears: a dialog in the middle of the screen for short
 * tasks, an alert dialog in the middle that only its buttons or Escape
 * close, for confirmations, or a side panel along the end edge at the full
 * height of the screen, for longer forms.
 */
export type ModalPresentationRole = "dialog" | "alert" | "side-panel";
