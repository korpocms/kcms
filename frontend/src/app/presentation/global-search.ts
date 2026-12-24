import { useState } from "react";

/**
 * The global search in the address of any page of the shell, ?suche=…
 * (PRD 011): a link with it opens the omnibox with that query, such as
 * the hint of a view whose query only the global search understands.
 */
export type GlobalSearchParams = { readonly suche?: string };

/**
 * Reads suche from the parsed address. The router parses values that
 * look like JSON, so a query such as 2024 arrives as a number and is
 * read back as text. An empty suche opens the empty omnibox.
 */
export function validateGlobalSearch(
  search: Record<string, unknown>,
): GlobalSearchParams {
  const suche = search.suche;
  return typeof suche === "string" ||
    typeof suche === "number" ||
    typeof suche === "boolean"
    ? { suche: String(suche) }
    : {};
}

/** The address search without the global search in it. */
export function withoutGlobalSearch<Search extends object>(
  search: Search,
): Omit<Search, "suche"> {
  const { suche: _, ...rest } = search as Search & { suche?: unknown };
  return rest;
}

/**
 * Whether the omnibox is open and its query, with the actions that
 * change them. suche is the global search in the address: when it
 * appears or changes, the omnibox opens with it. Closing the omnibox
 * empties the query and calls onLeaveAddress while the address still
 * holds a search, so Reload does not open it again.
 */
export function useGlobalSearch(
  suche: string | undefined,
  onLeaveAddress: () => void,
): {
  readonly isOpen: boolean;
  readonly query: string;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly onQueryChange: (query: string) => void;
} {
  const [isOpen, setOpen] = useState(suche !== undefined);
  const [query, setQuery] = useState(suche ?? "");
  const [known, setKnown] = useState(suche);
  if (suche !== known) {
    setKnown(suche);
    if (suche !== undefined) {
      setOpen(true);
      setQuery(suche);
    }
  }
  return {
    isOpen,
    query,
    onOpenChange: (open) => {
      setOpen(open);
      if (!open) {
        setQuery("");
        if (suche !== undefined) {
          onLeaveAddress();
        }
      }
    },
    onQueryChange: setQuery,
  };
}
