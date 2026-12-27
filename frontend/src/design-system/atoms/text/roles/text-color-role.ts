/**
 * The colour of a text by its meaning. faint is for text that only
 * gives context, such as the neighbouring months' dates in a calendar.
 * inherit takes the colour of the surrounding element, such as a block
 * filled with the primary colour that sets the text colour drawn on it.
 */
export type TextColorRole =
  | "default"
  | "muted"
  | "faint"
  | "primary"
  | "danger"
  | "inherit";
