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

/**
 * The address search of the Dateiablage: the query, and ?ordner=… with a
 * folder's path, such as "Vorstand/Protokolle", which the Dateiablage
 * opens; the global search hands its ordner: over this way.
 */
export type FilesSearch = QuerySearch & { readonly ordner?: string };

/** Reads q and ordner from the parsed address. */
export function validateFilesSearch(
  search: Record<string, unknown>,
): FilesSearch {
  const ordner = search.ordner;
  return {
    ...validateQuerySearch(search),
    ...(typeof ordner === "string" && ordner !== "" ? { ordner } : {}),
  };
}

/**
 * Where the Dateiablage goes once the folder of ?ordner=… is looked up:
 * the folder's own address, or the top without one, each with the query,
 * replacing the address with the path.
 */
export function folderFoundTarget(directoryId: string | null, query: string) {
  return directoryId === null
    ? ({
        to: "/dateiablage",
        search: querySearch(query),
        replace: true,
      } as const)
    : ({
        to: "/dateiablage/$directoryId",
        params: { directoryId },
        search: querySearch(query),
        replace: true,
      } as const);
}
