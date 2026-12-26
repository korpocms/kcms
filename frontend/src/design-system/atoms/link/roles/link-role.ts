/**
 * The look of a link: inline for a link in running text, navigation for
 * an entry of a navigation list, button for an action that leaves the
 * page, such as writing an e-mail or calling, card for the name of a
 * card whose whole area opens the link, quiet for a link that reads as
 * the text around it, such as a date in a muted line, with an icon as
 * trailing to show it opens something, brand for the name of an app or
 * organization that leads to its start page, ending in an ellipsis where
 * it does not fit, and glyph for a link shown only as its glyph, as a quiet
 * square button, such as download in a toolbar. A card link needs a
 * positioned card around it.
 */
export type LinkRole =
  | "inline"
  | "navigation"
  | "button"
  | "card"
  | "quiet"
  | "brand"
  | "glyph";
