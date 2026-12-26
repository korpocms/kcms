import { defineCatalog } from "./catalog";

/**
 * The words every search and filter bar shares, in the shape of the
 * design system's props: the shortcut that focuses the search, the name
 * of its suggestions, and the filter's button, sections, tags, and
 * reset. A feature's catalogue takes them in as search, so every bar
 * says the same.
 */
export type SearchLabels = {
  readonly shortcut: { readonly apple: string; readonly other: string };
  readonly suggestions: string;
  /** The heading of the suggestions that filter by a section, such as "Filtern nach Status". */
  readonly filterBy: (title: string) => string;
  readonly filter: {
    readonly label: string;
    readonly selectAll: string;
    readonly only: string;
    readonly tagLabels: {
      readonly edit: (title: string) => string;
      readonly remove: (title: string) => string;
    };
  };
  readonly reset: string;
};

export const searchLabels = defineCatalog<SearchLabels>({
  "de-DE": {
    shortcut: { apple: "⌘F", other: "Strg+F" },
    suggestions: "Vorschläge",
    filterBy: (title) => `Filtern nach ${title}`,
    filter: {
      label: "Filter",
      selectAll: "Alle auswählen",
      only: "nur",
      tagLabels: {
        edit: (title) => `${title} ändern`,
        remove: (title) => `Filter ${title} entfernen`,
      },
    },
    reset: "Filter zurücksetzen",
  },
});
