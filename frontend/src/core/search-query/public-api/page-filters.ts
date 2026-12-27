import { useState } from "react";

/**
 * A filter section a page keeps itself, outside a query: a multi section
 * picks any of its options, all of them by default unless defaultIds says
 * otherwise; a single section picks one, the first by default unless
 * defaultId says otherwise. showsOnly marks a single section that only
 * says how the list shows, such as its order, which the filter button
 * does not count.
 */
export type PageFilterSpec =
  | {
      readonly kind: "multi";
      readonly id: string;
      readonly options: readonly string[];
      readonly defaultIds?: readonly string[];
    }
  | {
      readonly kind: "single";
      readonly id: string;
      readonly options: readonly string[];
      readonly defaultId?: string;
      readonly showsOnly?: true;
    };

/**
 * A section of the page's filter in the shape of the design system's
 * sections without titles and labels. isSet says that the user chose it
 * on purpose, also its default, so it shows as a tag; onUnset returns it
 * to the default.
 */
export type PageFilterSection =
  | {
      readonly kind: "multi";
      readonly id: string;
      readonly selectedIds: readonly string[];
      readonly defaultIds: readonly string[];
      readonly isSet: boolean;
      readonly onUnset: () => void;
      readonly onChange: (ids: readonly string[]) => void;
      readonly options: readonly { readonly id: string }[];
    }
  | {
      readonly kind: "single";
      readonly id: string;
      readonly selectedId: string;
      readonly defaultId: string;
      readonly showsOnly?: true;
      readonly isSet: boolean;
      readonly onUnset: () => void;
      readonly options: readonly {
        readonly id: string;
        readonly onSelect: () => void;
      }[];
    };

/**
 * The filter of a page without a search, held by the page, with the same
 * rules as a query's: a section is unset, and its default applies, until
 * the user chooses, also the default; choices of options that went away,
 * such as an uploader whose photos were deleted, are left out. selected
 * gives what a section shows; reset unsets every section.
 */
export function usePageFilters(specs: readonly PageFilterSpec[]): {
  readonly sections: readonly PageFilterSection[];
  readonly selected: (id: string) => readonly string[];
  readonly reset: () => void;
} {
  const [chosen, setChosen] = useState<
    Readonly<Record<string, readonly string[]>>
  >({});
  const choose = (id: string, ids: readonly string[] | null) =>
    setChosen((previous) => {
      const { [id]: _, ...rest } = previous;
      return ids === null ? rest : { ...rest, [id]: ids };
    });
  const sections = specs.map((spec): PageFilterSection => {
    const kept = (chosen[spec.id] ?? []).filter((id) =>
      spec.options.includes(id),
    );
    const isSet = kept.length > 0;
    const onUnset = () => choose(spec.id, null);
    if (spec.kind === "multi") {
      const defaultIds = spec.defaultIds ?? spec.options;
      return {
        kind: "multi",
        id: spec.id,
        selectedIds: isSet ? kept : defaultIds,
        defaultIds,
        isSet,
        onUnset,
        // A multi section never shows nothing.
        onChange: (ids) => {
          if (ids.length > 0) {
            choose(spec.id, ids);
          }
        },
        options: spec.options.map((id) => ({ id })),
      };
    }
    const defaultId = spec.defaultId ?? spec.options[0] ?? "";
    return {
      kind: "single",
      id: spec.id,
      selectedId: isSet ? (kept[0] ?? defaultId) : defaultId,
      defaultId,
      ...(spec.showsOnly === true ? { showsOnly: true } : {}),
      isSet,
      onUnset,
      options: spec.options.map((id) => ({
        id,
        onSelect: () => choose(spec.id, [id]),
      })),
    };
  });
  return {
    sections,
    selected: (id) => {
      const section = sections.find((candidate) => candidate.id === id);
      if (section === undefined) {
        return [];
      }
      return section.kind === "multi"
        ? section.selectedIds
        : [section.selectedId];
    },
    reset: () => setChosen({}),
  };
}
