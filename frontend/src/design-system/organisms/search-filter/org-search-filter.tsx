import { type ReactElement, type ReactNode, useId, useState } from "react";
import { AtomFilterTag } from "../../atoms/filter-tag/atom-filter-tag.tsx";
import type { ShortcutLabels } from "../../atoms/key-hint/platform.ts";
import type { QueryMark } from "../../atoms/query-input/atom-query-input.tsx";
import { AtomSuggestionOption } from "../../atoms/suggestion-option/atom-suggestion-option.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { MolQueryField } from "../../molecules/query-field/mol-query-field.tsx";
import {
  type FilterMenuSection,
  filterSection,
  isChanged,
  OrgFilterMenu,
} from "../filter-menu/org-filter-menu.tsx";
import {
  filterSlot,
  inlineTags,
  lead,
  root,
  row,
  searchArea,
  suggestionList,
  summaryLine,
  tagRow,
} from "./org-search-filter.css.ts";

/**
 * The search of a list: what the field is called for assistive
 * technology, the placeholder that shows its purpose on the screen, such
 * as "Mitglieder suchen, z. B. status:Fux", the labels of the shortcut
 * that focuses it, such as "⌘F" and "Strg+F", and the query. marks,
 * fixedChip, and hint work as in MolQueryField.
 */
export type SearchFilterSearch = {
  readonly label: string;
  readonly shortcutLabels: ShortcutLabels;
  readonly placeholder: string;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly marks?: readonly QueryMark[];
  readonly fixedChip?: {
    readonly label: string;
    readonly removeLabel: string;
    readonly onRemove: () => void;
  };
  readonly hint?: { readonly text: string; readonly href: string };
  readonly suggestions?: SearchFilterSuggestions;
};

/**
 * What the search suggests while the user types, such as filters to add:
 * the name of the list for assistive technology, such as "Vorschläge",
 * and its entries. Choosing an entry calls its onSelect, which usually
 * applies a filter and clears the query.
 */
export type SearchFilterSuggestions = {
  readonly label: string;
  readonly items: readonly {
    readonly id: string;
    readonly label: string;
    readonly detail?: string;
    readonly glyph?: IconGlyph;
    readonly onSelect: () => void;
  }[];
};

/**
 * The filter of a list: its sections, as OrgFilterMenu takes them, and
 * the labels of the tags, such as "Semester ändern" and "Filter Semester
 * entfernen" for the section titled "Semester".
 */
export type SearchFilterFilter = {
  readonly tagLabels: {
    readonly edit: (title: string) => string;
    readonly remove: (title: string) => string;
  };
  readonly label: string;
  readonly selectAll: string;
  readonly only: string;
  readonly sections: readonly FilterMenuSection[];
  readonly reset: { readonly label: string; readonly onReset: () => void };
};

/**
 * What a search filter holds: a search with or without a filter, or a
 * filter alone with an optional summary, such as "12 von 48 Fotos".
 */
export type SearchFilterProps =
  | {
      readonly search: SearchFilterSearch;
      readonly filter?: SearchFilterFilter;
      readonly summary?: never;
    }
  | {
      readonly search?: never;
      readonly filter: SearchFilterFilter;
      readonly summary?: string;
    };

/**
 * The search and filter of a list in one row, the same wherever a list is
 * narrowed, such as a page's toolbar or a list in a side panel: the
 * search takes the room and the filter keeps its place at the end, also
 * on a phone. Without a search the summary takes its place. The search
 * takes Command+F or Ctrl+F from the browser's find, everywhere on the
 * page, and shows that shortcut while it has no focus.
 *
 * Every multi section that differs from its default is a filter that
 * applies, and shows as a tag with the section's title and the chosen
 * options, such as "Semester: WS 2026/27": inside the search field before
 * the query, or after the summary; where the component is too narrow for
 * that, such as on a phone, in a row of their own below, so they are
 * never cut short. A press on a tag opens its section to
 * change it; × returns the section to its default, and so does Backspace
 * at the start of an empty query for the last tag. Single sections, such
 * as the grouping or the order, show no tag; they count on the filter
 * button like every changed section.
 */
export function OrgSearchFilter(props: SearchFilterProps): ReactElement {
  const filter = props.filter;
  const tags = (filter === undefined ? [] : tagsOf(filter)).map((tag) => (
    <FilterTag key={tag.section.id} tag={tag} filter={filter} />
  ));
  const hasTagRow = tags.length > 0;
  return (
    <div className={root}>
      <div className={row}>
        <div className={lead}>
          {leading(props.search, props.summary, filter, tags)}
        </div>
        {filter !== undefined && (
          <div className={filterSlot}>
            <OrgFilterMenu
              label={filter.label}
              selectAll={filter.selectAll}
              only={filter.only}
              sections={filter.sections}
              reset={filter.reset}
            />
          </div>
        )}
      </div>
      {hasTagRow && <div className={tagRow}>{tags}</div>}
    </div>
  );
}

function leading(
  search: SearchFilterSearch | undefined,
  summary: string | undefined,
  filter: SearchFilterFilter | undefined,
  tagList: readonly ReactElement[],
): ReactNode {
  if (search !== undefined) {
    return (
      <Search
        search={search}
        tags={
          tagList.length === 0 ? undefined : (
            <div className={inlineTags}>{tagList}</div>
          )
        }
        onBackspaceAtStart={lastRemoval(
          filter === undefined ? [] : tagsOf(filter),
        )}
      />
    );
  }
  return (
    <div className={summaryLine}>
      {summary !== undefined && (
        <AtomText text={summary} font="body" color="muted" />
      )}
      <div className={inlineTags}>{tagList}</div>
    </div>
  );
}

/**
 * The search field with its suggestions below it while it has the focus
 * and a query: the arrow keys move through them, Enter chooses the active
 * one, and so does a press.
 */
function Search(props: {
  search: SearchFilterSearch;
  tags: ReactNode;
  onBackspaceAtStart: (() => void) | undefined;
}): ReactElement {
  const search = props.search;
  const listId = useId();
  const [hasFocus, setFocus] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const items = search.suggestions?.items ?? [];
  const isOpen = hasFocus && search.query.trim() !== "" && items.length > 0;
  const active = isOpen ? items[activeIndex] : undefined;
  const optionId = (id: string) => `${listId}-${id}`;
  const choose = (index: number) => {
    items[index]?.onSelect();
    setActiveIndex(-1);
  };
  return (
    <div className={searchArea}>
      <MolQueryField
        label={search.label}
        placeholder={search.placeholder}
        query={search.query}
        onQueryChange={(query) => {
          setActiveIndex(-1);
          search.onQueryChange(query);
        }}
        marks={search.marks ?? []}
        fixedChip={search.fixedChip}
        hint={search.hint}
        shortcut={{ key: "f", labels: search.shortcutLabels }}
        isLabelHidden
        tags={props.tags}
        onBackspaceAtStart={props.onBackspaceAtStart}
        onFocusChange={(isFocused) => {
          setFocus(isFocused);
          setActiveIndex(-1);
        }}
        combobox={
          search.suggestions === undefined
            ? undefined
            : {
                listId: isOpen ? listId : null,
                activeId: active === undefined ? null : optionId(active.id),
              }
        }
        onKey={(key) => {
          if (!isOpen) {
            return false;
          }
          switch (key) {
            case "ArrowDown":
              setActiveIndex((activeIndex + 1) % items.length);
              return true;
            case "ArrowUp":
              setActiveIndex(
                activeIndex <= 0 ? items.length - 1 : activeIndex - 1,
              );
              return true;
            case "Enter":
              if (active === undefined) {
                return false;
              }
              choose(activeIndex);
              return true;
            case "Tab":
            case "ShiftTab":
            case "BackspaceAtStart":
              return false;
          }
        }}
      />
      {isOpen && (
        // Keeps the focus in the field, also while the list's scrollbar is
        // dragged, so the list stays open.
        <div
          className={suggestionList}
          id={listId}
          role="listbox"
          aria-label={search.suggestions?.label}
          onPointerDown={(event) => event.preventDefault()}
        >
          {items.map((item, index) => (
            <AtomSuggestionOption
              key={item.id}
              id={optionId(item.id)}
              label={item.label}
              detail={item.detail}
              glyph={item.glyph}
              isActive={index === activeIndex}
              onHover={() => setActiveIndex(index)}
              onPress={() => choose(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

type MultiSection = Extract<FilterMenuSection, { kind: "multi" }>;

/** A changed multi section, shown as a tag with its chosen options. */
type Tag = { readonly section: MultiSection; readonly value: string };

function tagsOf(filter: SearchFilterFilter): readonly Tag[] {
  return filter.sections.flatMap((section) =>
    section.kind === "multi" && isChanged(section)
      ? [
          {
            section,
            value: section.options
              .filter((option) => section.selectedIds.includes(option.id))
              .map((option) => option.label)
              .join(", "),
          },
        ]
      : [],
  );
}

function lastRemoval(tags: readonly Tag[]): (() => void) | undefined {
  const last = tags.at(-1)?.section;
  return last === undefined ? undefined : () => last.onChange(last.defaultIds);
}

function FilterTag(props: {
  tag: Tag;
  filter: SearchFilterFilter | undefined;
}): ReactElement {
  const [isOpen, setOpen] = useState(false);
  const section = props.tag.section;
  const filter = props.filter;
  return (
    <AtomFilterTag
      name={section.title}
      value={props.tag.value}
      editLabel={filter?.tagLabels.edit(section.title) ?? section.title}
      removeLabel={filter?.tagLabels.remove(section.title) ?? section.title}
      isOpen={isOpen}
      onOpenChange={setOpen}
      onRemove={() => section.onChange(section.defaultIds)}
    >
      {filterSection(section, filter?.selectAll ?? "", filter?.only ?? "")}
    </AtomFilterTag>
  );
}
