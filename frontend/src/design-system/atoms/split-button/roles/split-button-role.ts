/**
 * The emphasis of a split button: primary for the main action of a
 * screen, secondary for further actions. There is no quiet split button,
 * which would have no outline to join its parts, and no danger one,
 * because a destructive action never sits behind a one-click main part.
 */
export type SplitButtonRole = "primary" | "secondary";
