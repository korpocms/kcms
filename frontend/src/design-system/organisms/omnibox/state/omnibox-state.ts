/**
 * What the omnibox shows: idle while there is nothing to search for yet,
 * such as before the first letters, loading while results are on their
 * way, ready once they are there, and failed when they could not be
 * loaded.
 */
export type OmniboxState = "idle" | "loading" | "ready" | "failed";
