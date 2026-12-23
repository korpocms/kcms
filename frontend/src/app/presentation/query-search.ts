/**
 * The search query of a view in its address, ?q=… (PRD 011, "The query
 * is part of the URL"). An empty query is left out.
 */
export type QuerySearch = { readonly q?: string };

/**
 * How a change of the query came about: typing replaces the address, so
 * Back does not step through every keystroke; a filter control adds a
 * history entry.
 */
export type QueryChange = "typing" | "control";

/**
 * Reads q from the parsed address. The router parses values that look
 * like JSON, so a query such as 2024 or true arrives as a number or a
 * boolean and is read back as text.
 */
export function validateQuerySearch(
  search: Record<string, unknown>,
): QuerySearch {
  const q = search.q;
  const text =
    typeof q === "string" || typeof q === "number" || typeof q === "boolean"
      ? String(q)
      : "";
  return text === "" ? {} : { q: text };
}

/** The query in the address, empty without one. */
export function queryOf(search: QuerySearch): string {
  return search.q ?? "";
}

/** The address search for a query, without q when it is empty. */
export function querySearch(query: string): QuerySearch {
  return query === "" ? {} : { q: query };
}

/** Whether a change of the query replaces the current history entry. */
export function replacesHistory(change: QueryChange): boolean {
  return change === "typing";
}
