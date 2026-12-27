import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useId,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomFilterTag } from "../../atoms/filter-tag/atom-filter-tag.tsx";
import type { ShortcutLabels } from "../../atoms/key-hint/platform.ts";
import type { QueryMark } from "../../atoms/query-input/atom-query-input.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomSuggestionOption } from "../../atoms/suggestion-option/atom-suggestion-option.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { besideTheSidebar, useMediaQuery } from "../../tokens/media.ts";
import { MolFilterSingleSelect } from "../../molecules/filter-single-select/mol-filter-single-select.tsx";
import { MolQueryField } from "../../molecules/query-field/mol-query-field.tsx";
import {
  type FilterMenuSection,
  filterSection,
  isChanged,
  OrgFilterMenu,
} from "../filter-menu/org-filter-menu.tsx";
import {
  filterSlot,
  groupHeading,
  inlineTags,
  lead,
  probe,
  resultLine,
  root,
  row,
  searchArea,
  suggestionGroup,
  suggestionList,
  summaryLine,
  tagRow,
} from "./org-search-filter.css.ts";

/**
 * The search of a list: what the field is called for assistive
 * technology, the placeholder that shows its purpose on the screen, such
 * as "Mitglieder suchen, z. B. status:Fux", the labels of the shortcut
 * that focuses it, such as "⌘F" and "Strg+F", and the query. marks
 * and hint work as in MolQueryField. problems are the parts of
 * the query that do not apply, completions complete the typed word, and
 * queryLabels words both. onCommit, when given, is
 * called when the user is done typing: on Enter without a chosen
 * suggestion, and when the field loses the focus.
 */
export type SearchFilterSearch = {
  readonly label: string;
  readonly shortcutLabels: ShortcutLabels;
  readonly placeholder: string;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly marks?: readonly QueryMark[];
  readonly hint?: { readonly text: string; readonly href: string };
  readonly problems?: readonly SearchFilterProblem[];
  readonly completions?: readonly SearchFilterCompletion[];
  readonly queryLabels?: SearchFilterQueryLabels;
  readonly suggestions?: SearchFilterSuggestions;
  readonly onCommit?: () => void;
  /** Whether the field takes the focus when it appears, such as in a panel opened to search. */
  readonly autoFocus?: boolean;
};

/**
 * A part of the query that does not apply, such as "status:Fuxx", as the
 * query's parser describes it: part is its text, or null for a problem of
 * the whole query; code what is wrong; keyword and value the part as
 * typed; name the keyword it means, such as "status", which is the id of
 * its filter section, if any. fixes replace the part, and offers says what
 * they are. onRemove takes the part out of the query. kind empty marks a
 * filter without a value, such as "semester:", which applies nothing: a
 * plain tag that offers the values, with no line below the field.
 */
export type SearchFilterProblem = {
  readonly id: string;
  readonly part: string | null;
  readonly kind?: "unapplied" | "empty";
  readonly code: string;
  readonly keyword: string;
  readonly name?: string;
  readonly value: string;
  readonly offers: "values" | "keywords" | "fix" | "none";
  readonly fixes: readonly {
    readonly id: string;
    readonly label: string;
    readonly onSelect: () => void;
  }[];
  readonly onRemove: (() => void) | null;
};

/**
 * A completion of the word being typed, such as "format:" for "fo"; its
 * label is query text.
 */
export type SearchFilterCompletion = {
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
};

/**
 * The words for problems and completions: the heading of the
 * completions; the value of an empty filter's tag, such as "Alle";
 * what is wrong with a part; the title of its fixes by what they are;
 * and the names of a red tag's buttons.
 */
export type SearchFilterQueryLabels = {
  readonly complete: string;
  readonly choose: string;
  readonly problems: {
    readonly text: (problem: SearchFilterProblem) => string;
    readonly offers: {
      readonly values: string;
      readonly keywords: string;
      readonly fix: string;
    };
    readonly fix: (part: string) => string;
    readonly remove: (part: string) => string;
  };
};

/**
 * What the search suggests while it has the focus, such as filters to
 * add while the user types, or the keywords it understands while the
 * field is empty: the name of the list for assistive technology, such as
 * "Vorschläge", and its entries. group, such as "Filtern nach Status",
 * says what choosing the entries does; entries of one group follow each
 * other under it. Choosing an entry calls its onSelect, which usually
 * applies a filter and clears the query.
 */
export type SearchFilterSuggestions = {
  readonly label: string;
  readonly items: readonly {
    readonly id: string;
    readonly label: string;
    readonly detail?: string;
    readonly glyph?: IconGlyph;
    readonly group?: string;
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
    readonly all?: string;
    readonly not?: string;
    /** The note above the options a prefix means, such as "beginnt mit „bur“". */
    readonly startsWith?: (prefixes: readonly string[]) => string;
  };
  readonly label: string;
  readonly selectAll: string;
  readonly only: string;
  /** The button that closes the filter's sheet on a phone, such as "Fertig". */
  readonly done?: string;
  readonly sections: readonly FilterMenuSection[];
  readonly reset: { readonly label: string; readonly onReset: () => void };
};

/**
 * What the list shows for the search and the filter, such as "12 von 48
 * Fotos", with an optional link, such as to the global search. isEmpty
 * says that nothing matched; while a filter applies, the result then
 * offers the filter's reset.
 */
export type SearchFilterResult = {
  readonly text: string;
  readonly link?: { readonly label: string; readonly href: string };
  readonly isEmpty?: boolean;
};

/**
 * What a search filter holds: a search with or without a filter, or a
 * filter alone, each with an optional result.
 */
export type SearchFilterProps =
  | {
      readonly search: SearchFilterSearch;
      readonly filter?: SearchFilterFilter;
      readonly result?: SearchFilterResult;
    }
  | {
      readonly search?: never;
      readonly filter: SearchFilterFilter;
      readonly result?: SearchFilterResult;
    };

/**
 * The search and filter of a list in one row, the same wherever a list is
 * narrowed, such as a page's toolbar or a list in a side panel: the
 * search takes the room and the filter keeps its place at the end, also
 * on a phone. Without a search the result takes its place, otherwise it
 * shows on a line below. The search
 * takes Command+F or Ctrl+F from the browser's find, everywhere on the
 * page, and shows that shortcut while it has no focus.
 *
 * Every multi section that differs from its default is a filter that
 * applies, and shows as a tag with the section's title and the chosen
 * options, such as "Semester: WS 2026/27": inside the search field before
 * the query, or after the result; where the component is too narrow for
 * that, such as on a phone, in a row of their own below, so they are
 * never cut short. A single section, such as the grouping or the order,
 * shows as a tag too while it differs from its default, such as
 * "Gruppieren: Nicht gruppieren", so the bar always says what the filter
 * button counts. A section the user set on purpose, isSet, shows as a
 * tag even at its default, such as "Semester: Alle" when every option is
 * chosen and tagLabels.all says "Alle". A press on a tag opens its section
 * to change it; × returns the section to its default, unset, and so does
 * Backspace at the start of an empty query for the last tag. Typing a section's title or an
 * option's name, such as "grupp" or "Vorname", suggests the options of
 * single sections; choosing one replaces the typed word.
 */
export function OrgSearchFilter(props: SearchFilterProps): ReactElement {
  const filter =
    props.filter === undefined ? undefined : withExcluded(props.filter);
  const rootRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const hasRoom = useHasRoom(rootRef, probeRef);
  // The tag whose section is open stays while the section returns to its
  // default, such as after "select all", so the open section stays too.
  const [openId, setOpenId] = useState<string | null>(null);
  // On a phone a tag opens the filter's sheet at its section instead of
  // a panel below it, which the keyboard would leave no room for.
  const isWide = useMediaQuery(besideTheSidebar);
  const [sheet, setSheet] = useState<{ isOpen: boolean; id?: string }>({
    isOpen: false,
  });
  const tagList = filter === undefined ? [] : tagsOf(filter, openId);
  const problems = props.search?.problems ?? [];
  const labels = props.search?.queryLabels;
  const chips =
    labels === undefined
      ? []
      : problems.flatMap((problem) =>
          problem.part === null || problem.onRemove === null
            ? []
            : [{ problem, part: problem.part, remove: problem.onRemove }],
        );
  const tags = [
    ...tagList.map((tag) => (
      <FilterTag
        key={tag.section.id}
        tag={tag}
        filter={filter}
        isOpen={openId === tag.section.id}
        onOpenChange={(isOpen) =>
          isWide || !isOpen
            ? setOpenId(isOpen ? tag.section.id : null)
            : setSheet({ isOpen: true, id: tag.section.id })
        }
      />
    )),
    ...(labels === undefined
      ? []
      : chips.map((chip) => (
          <ProblemTag
            key={chip.problem.id}
            problem={chip.problem}
            part={chip.part}
            onRemove={chip.remove}
            labels={labels}
            filter={filter}
            isOpen={openId === `problem-${chip.problem.id}`}
            onOpenChange={(isOpen) =>
              setOpenId(isOpen ? `problem-${chip.problem.id}` : null)
            }
          />
        ))),
  ];
  const inline =
    hasRoom && tags.length > 0 ? (
      <div className={inlineTags}>{tags}</div>
    ) : undefined;
  const result = props.result;
  return (
    <div className={root} ref={rootRef}>
      <div className={probe} ref={probeRef} />
      <div className={row}>
        <div className={lead}>
          {props.search === undefined ? (
            <div className={summaryLine}>
              {result !== undefined && (
                <ResultLine result={result} filter={filter} />
              )}
              {inline}
            </div>
          ) : (
            <Search
              search={props.search}
              sections={(filter?.sections ?? []).flatMap((section) =>
                section.kind === "single" ? [section] : [],
              )}
              tags={inline}
              onBackspaceAtStart={
                chips.at(-1)?.remove ?? tagList.at(-1)?.remove
              }
            />
          )}
        </div>
        {filter !== undefined && (
          <div className={filterSlot}>
            <OrgFilterMenu
              label={filter.label}
              selectAll={filter.selectAll}
              only={filter.only}
              sections={filter.sections}
              reset={filter.reset}
              hasWarning={chips.some((chip) => chip.problem.kind !== "empty")}
              isOpen={sheet.isOpen}
              onOpenChange={(isOpen) => setSheet({ isOpen })}
              {...(sheet.id === undefined ? {} : { focusedId: sheet.id })}
              {...(filter.done === undefined ? {} : { done: filter.done })}
            />
          </div>
        )}
      </div>
      {!hasRoom && tags.length > 0 && <div className={tagRow}>{tags}</div>}
      {props.search !== undefined && result !== undefined && (
        <ResultLine result={result} filter={filter} />
      )}
    </div>
  );
}

/**
 * Whether the component is at least as wide as its probe, so tags fit
 * inside the field. It measures itself, so it decides the same on a page
 * and in a side panel.
 */
function useHasRoom(
  rootRef: RefObject<HTMLDivElement | null>,
  probeRef: RefObject<HTMLDivElement | null>,
): boolean {
  const [hasRoom, setRoom] = useState(true);
  useLayoutEffect(() => {
    const rootElement = rootRef.current;
    const probeElement = probeRef.current;
    if (rootElement === null || probeElement === null) {
      return;
    }
    const measure = () =>
      setRoom(rootElement.clientWidth >= probeElement.offsetWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rootElement);
    return () => observer.disconnect();
  }, [rootRef, probeRef]);
  return hasRoom;
}

function ResultLine(props: {
  result: SearchFilterResult;
  filter: SearchFilterFilter | undefined;
}): ReactElement {
  const { result, filter } = props;
  const reset =
    result.isEmpty === true && filter?.sections.some(isChanged) === true
      ? filter.reset
      : undefined;
  return (
    <div className={resultLine}>
      <AtomText text={result.text} font="body-small" color="muted" />
      {result.link !== undefined && (
        <AtomLink label={result.link.label} href={result.link.href} />
      )}
      {reset !== undefined && (
        <AtomButton
          label={reset.label}
          appearance="secondary"
          onPress={reset.onReset}
        />
      )}
    </div>
  );
}

/**
 * The search field with its suggestions below it while it has the focus
 * and there are any: the arrow keys move through them, Enter chooses the
 * active one, and so does a press.
 */
function Search(props: {
  search: SearchFilterSearch;
  sections: readonly SingleSection[];
  tags: ReactNode;
  onBackspaceAtStart: (() => void) | undefined;
}): ReactElement {
  const search = props.search;
  const listId = useId();
  // An option chosen from the suggestions, picked once the typed word is
  // gone, so its section writes with the query as it then is.
  const [pending, setPending] = useState<{
    readonly section: string;
    readonly option: string;
  } | null>(null);
  useEffect(() => {
    if (pending === null) {
      return;
    }
    props.sections
      .find((section) => section.id === pending.section)
      ?.options.find((option) => option.id === pending.option)
      ?.onSelect();
    setPending(null);
  }, [pending, props.sections]);
  const sectionItems = optionSuggestions(props.sections, search.query).map(
    (entry): SearchFilterSuggestions["items"][number] => ({
      id: `option-${entry.section}-${entry.option}`,
      label: entry.label,
      group: entry.group,
      onSelect: () => {
        search.onQueryChange(entry.rest);
        setPending({ section: entry.section, option: entry.option });
      },
    }),
  );
  const [hasFocus, setFocus] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const completions = (search.completions ?? []).map((completion) => ({
    ...completion,
    group: search.queryLabels?.complete,
  }));
  const items = [
    ...completions,
    ...(search.suggestions?.items ?? []),
    ...sectionItems,
  ];
  const isOpen = hasFocus && items.length > 0;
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
        hint={search.hint}
        notes={
          search.queryLabels === undefined
            ? undefined
            : (search.problems ?? [])
                .filter((problem) => problem.kind !== "empty")
                .map((problem) => ({
                  id: problem.id,
                  text: search.queryLabels?.problems.text(problem) ?? "",
                }))
        }
        shortcut={{ key: "f", labels: search.shortcutLabels }}
        isLabelHidden
        tags={props.tags}
        onBackspaceAtStart={props.onBackspaceAtStart}
        autoFocus={search.autoFocus}
        onFocusChange={(isFocused) => {
          setFocus(isFocused);
          setActiveIndex(-1);
          if (!isFocused) {
            search.onCommit?.();
          }
        }}
        combobox={
          search.suggestions === undefined && props.sections.length === 0
            ? undefined
            : {
                listId: isOpen ? listId : null,
                activeId: active === undefined ? null : optionId(active.id),
              }
        }
        onKey={(key) => {
          if (key === "Enter" && active === undefined) {
            search.onCommit?.();
            return false;
          }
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
          {runsOf(items).map((run) => {
            const options = run.items.map(({ item, index }) => (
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
            ));
            if (run.group === undefined) {
              return options;
            }
            const headingId = `${listId}-group-${run.items[0]?.index}`;
            return (
              // biome-ignore lint/a11y/useSemanticElements: options of a listbox are grouped by role="group"; a fieldset groups form controls.
              <div
                key={headingId}
                role="group"
                aria-labelledby={headingId}
                className={suggestionGroup}
              >
                <div id={headingId} className={groupHeading}>
                  <AtomText text={run.group} font="body-small" color="muted" />
                </div>
                {options}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

type SuggestionItem = SearchFilterSuggestions["items"][number];

/** Runs of entries of the same group, each with its place in the list. */
function runsOf(items: readonly SuggestionItem[]): readonly {
  readonly group: string | undefined;
  readonly items: readonly { item: SuggestionItem; index: number }[];
}[] {
  return items.reduce<
    {
      group: string | undefined;
      items: { item: SuggestionItem; index: number }[];
    }[]
  >((runs, item, index) => {
    const last = runs.at(-1);
    if (last !== undefined && last.group === item.group) {
      last.items.push({ item, index });
      return runs;
    }
    runs.push({ group: item.group, items: [{ item, index }] });
    return runs;
  }, []);
}

type SingleSection = Extract<FilterMenuSection, { kind: "single" }>;

/**
 * A changed section, shown as a tag with its chosen options, and how its
 * × returns it to its default.
 */
/**
 * The filter with each section's excluded options as a section of its
 * own after it, with "nicht" before them, so they show as their own tag
 * and menu section: "Status: nicht Fux".
 */
function withExcluded(filter: SearchFilterFilter): SearchFilterFilter {
  const not = filter.tagLabels.not ?? "";
  return {
    ...filter,
    sections: filter.sections.flatMap((section): FilterMenuSection[] => {
      if (section.kind !== "multi") {
        return [section];
      }
      const prefixes = section.text?.prefixes ?? [];
      const startsWith = filter.tagLabels.startsWith;
      const noted =
        prefixes.length === 0 || startsWith === undefined
          ? section
          : { ...section, note: startsWith(prefixes) };
      if (noted.excluded === undefined) {
        return [noted];
      }
      const { excluded, ...included } = noted;
      return [
        included,
        {
          kind: "multi",
          id: `${section.id}-excluded`,
          title: section.title,
          negated: true,
          options: excluded.options.map((option) => ({
            ...option,
            label: `${not} ${option.label}`.trim(),
          })),
          selectedIds: excluded.selectedIds,
          defaultIds: [],
          isSet: true,
          onChange: excluded.onChange,
          onUnset: excluded.onUnset,
        },
      ];
    }),
  };
}

type Tag = {
  readonly section: FilterMenuSection;
  readonly value: string;
  readonly remove: () => void;
};

function tagsOf(
  filter: SearchFilterFilter,
  openId: string | null,
): readonly Tag[] {
  return filter.sections
    .filter(
      (section) =>
        isChanged(section) || section.isSet === true || section.id === openId,
    )
    .map((section) => tagOf(section, filter.tagLabels));
}

function tagOf(
  section: FilterMenuSection,
  labels: SearchFilterFilter["tagLabels"],
): Tag {
  const all = labels.all;
  switch (section.kind) {
    case "multi": {
      const chosen = section.options.filter((option) =>
        section.selectedIds.includes(option.id),
      );
      return {
        section,
        value:
          section.text?.shown ??
          (all !== undefined &&
          chosen.length > 1 &&
          chosen.length === section.options.length
            ? all
            : chosen.map((option) => option.label).join(", ")),
        remove: section.onUnset ?? (() => section.onChange(section.defaultIds)),
      };
    }
    case "dates":
      return {
        section,
        // A quick range reads as its name, such as "Heute".
        value:
          section.presets.find((preset) => preset.isSelected)?.label ??
          section.value,
        remove: section.onUnset ?? (() => section.onRange("", "")),
      };
    case "single": {
      const defaultId = section.defaultId ?? section.options[0]?.id;
      return {
        section,
        value:
          section.options.find((option) => option.id === section.selectedId)
            ?.label ?? "",
        remove:
          section.onUnset ??
          (() =>
            section.options
              .find((option) => option.id === defaultId)
              ?.onSelect()),
      };
    }
  }
}

/**
 * The options of single sections the last typed word points to: every
 * other option of a section whose title starts with it, such as "grupp",
 * or an option with a word that starts with it, such as "vorn". rest is
 * the query without that word.
 */
function optionSuggestions(
  sections: readonly SingleSection[],
  query: string,
): readonly {
  readonly section: string;
  readonly option: string;
  readonly label: string;
  readonly group: string;
  readonly rest: string;
}[] {
  const match = /(\S+)$/u.exec(query);
  const word = fold(match?.[1] ?? "");
  if (match === null || word.length < 2) {
    return [];
  }
  const rest = query.slice(0, match.index).trimEnd();
  const starts = (text: string) =>
    fold(text)
      .split(/\s+/u)
      .some((part) => part.startsWith(word));
  return sections.flatMap((section) =>
    section.options
      .filter(
        (option) =>
          option.id !== section.selectedId &&
          (fold(section.title).startsWith(word) || starts(option.label)),
      )
      .map((option) => ({
        section: section.id,
        option: option.id,
        label: option.label,
        group: section.title,
        rest,
      })),
  );
}

/** Text as compared: lowercase, without accents. */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
}

/**
 * A part of the query that does not apply, as a red tag, or an empty
 * filter, as a plain one. Its panel is the filter's own section where the
 * part means one, such as the statuses, so a pick replaces the part;
 * otherwise the part's fixes. × removes it.
 */
function ProblemTag(props: {
  problem: SearchFilterProblem;
  part: string;
  onRemove: () => void;
  labels: SearchFilterQueryLabels;
  filter: SearchFilterFilter | undefined;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}): ReactElement {
  const { problem, labels, filter } = props;
  const section =
    problem.offers === "values"
      ? filter?.sections.find((candidate) => candidate.id === problem.name)
      : undefined;
  const isEmpty = problem.kind === "empty";
  // An empty filter names its keyword, which the tag follows with a colon.
  const name = isEmpty ? (section?.title ?? problem.keyword) : props.part;
  return (
    <AtomFilterTag
      name={name}
      value={isEmpty ? labels.choose : ""}
      isUnapplied={!isEmpty}
      editLabel={
        isEmpty && filter !== undefined
          ? filter.tagLabels.edit(name)
          : labels.problems.fix(props.part)
      }
      removeLabel={
        isEmpty && filter !== undefined
          ? filter.tagLabels.remove(name)
          : labels.problems.remove(props.part)
      }
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
      onRemove={props.onRemove}
    >
      {section !== undefined && filter !== undefined ? (
        filterSection(section, filter.selectAll, filter.only)
      ) : problem.offers === "none" ? (
        <AtomText text={labels.problems.text(problem)} font="body-small" />
      ) : (
        <MolFilterSingleSelect
          title={labels.problems.offers[problem.offers]}
          options={problem.fixes}
          selectedId=""
          onChange={(id) =>
            problem.fixes.find((fix) => fix.id === id)?.onSelect()
          }
        />
      )}
    </AtomFilterTag>
  );
}

function FilterTag(props: {
  tag: Tag;
  filter: SearchFilterFilter | undefined;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}): ReactElement {
  const section = props.tag.section;
  const filter = props.filter;
  // The included and the excluded tag of one filter need different names.
  const named =
    section.kind === "multi" && section.negated === true
      ? `${section.title} (${filter?.tagLabels.not ?? ""})`
      : section.title;
  return (
    <AtomFilterTag
      name={section.title}
      value={props.tag.value}
      editLabel={filter?.tagLabels.edit(named) ?? named}
      removeLabel={filter?.tagLabels.remove(named) ?? named}
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
      onRemove={props.tag.remove}
      {...(section.kind === "multi" && section.text !== undefined
        ? { text: section.text }
        : {})}
    >
      {filterSection(section, filter?.selectAll ?? "", filter?.only ?? "")}
    </AtomFilterTag>
  );
}
