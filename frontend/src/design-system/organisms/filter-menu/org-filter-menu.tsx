import {
  type KeyboardEvent,
  type ReactElement,
  useEffect,
  useRef,
  useState,
} from "react";
import { AtomMenuRow } from "../../atoms/menu-row/atom-menu-row.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolFilterMenu } from "../../molecules/filter-menu/mol-filter-menu.tsx";
import { MolFilterMultiSelect } from "../../molecules/filter-multi-select/mol-filter-multi-select.tsx";
import { MolFilterSingleSelect } from "../../molecules/filter-single-select/mol-filter-single-select.tsx";
import {
  MolFilterSortSelect,
  type SortDirection,
} from "../../molecules/filter-sort-select/mol-filter-sort-select.tsx";
import { MolDateField } from "../../molecules/date-field/mol-date-field.tsx";
import {
  dateFields,
  menuGroup,
  menuRows,
  noted,
  openSection,
  resetRow,
  rowSeparator,
} from "./org-filter-menu.css.ts";

/**
 * One section of a filter menu. A multi section picks which entries a
 * list shows: any number of its options, defaultIds when nothing is
 * filtered, never none. A section of entries picked elsewhere, such as
 * from the suggestions of a search, offers only those and has no
 * defaultIds: picked, they filter; its tag removes them all. A single section picks one way to show them,
 * such as the grouping or the order; defaultId names its default, the
 * first option without it. Option ids must be unique within their
 * section. count, when given, is how many entries an option shows; the
 * menu adds it to the label, a tag does not. isSet says that the user
 * chose the section on purpose, also its default, so it shows as a tag;
 * onUnset then returns it to not chosen, which the tag's × calls.
 * showsOnly marks a single section that only says how the list shows,
 * such as the order or grouping: the button does not count it. text,
 * when given, lets a multi section's tag be edited in place as its
 * values separated by commas; shown then replaces the tag's value.
 * excluded, when given, are the options a multi section's filter keeps
 * out, such as Fux for -status:Fux; a search shows them as a section and
 * tag of their own, "Status: nicht Fux". negated marks such a section.
 * isSearchable gives a multi section the search of a long list whatever
 * its length, such as the semesters, which only grow. matches, when
 * given, is more text an option's search finds it by, such
 * as a semester's other spellings. note, when given, is a line above a
 * multi section's options, such as
 * "beginnt mit „bur“". A dates section filters by days: quick ranges
 * such as "Heute", and from and to fields as YYYY-MM-DD; value is its
 * filter as the tag shows it, such as "nach 2025", empty while unset.
 * A sort section picks the field a list sorts by, each with its natural
 * direction, and the direction; a field starts in its natural direction.
 */
export type FilterMenuSection =
  | {
      readonly kind: "multi";
      readonly id: string;
      readonly title: string;
      readonly selectedIds: readonly string[];
      readonly defaultIds: readonly string[];
      readonly options: readonly {
        readonly id: string;
        readonly label: string;
        readonly count?: number;
        readonly matches?: string;
      }[];
      readonly onChange: (ids: readonly string[]) => void;
      readonly isSet?: boolean;
      readonly onUnset?: () => void;
      readonly isSearchable?: boolean;
      readonly negated?: boolean;
      readonly excluded?: {
        readonly options: readonly {
          readonly id: string;
          readonly label: string;
        }[];
        readonly selectedIds: readonly string[];
        readonly onChange: (ids: readonly string[]) => void;
        readonly onUnset: () => void;
      };
      readonly note?: string;
      readonly text?: {
        readonly value: string;
        readonly shown?: string;
        readonly prefixes?: readonly string[];
        readonly onChange: (text: string) => void;
      };
    }
  | {
      readonly kind: "dates";
      readonly id: string;
      readonly title: string;
      readonly value: string;
      readonly from?: string;
      readonly to?: string;
      readonly presets: readonly {
        readonly id: string;
        readonly label: string;
        readonly isSelected: boolean;
        readonly onSelect: () => void;
      }[];
      readonly fromLabel: string;
      readonly toLabel: string;
      readonly onRange: (from: string, to: string) => void;
      readonly isSet?: boolean;
      readonly onUnset?: () => void;
    }
  | {
      readonly kind: "single";
      readonly id: string;
      readonly title: string;
      readonly selectedId: string;
      readonly defaultId?: string;
      readonly showsOnly?: boolean;
      readonly options: readonly {
        readonly id: string;
        readonly label: string;
        readonly onSelect: () => void;
      }[];
      readonly isSet?: boolean;
      readonly onUnset?: () => void;
    }
  | {
      readonly kind: "sort";
      readonly id: string;
      readonly title: string;
      readonly selectedId: string;
      readonly defaultId?: string;
      readonly options: readonly {
        readonly id: string;
        readonly label: string;
        readonly direction: SortDirection;
        readonly onSelect: () => void;
      }[];
      readonly direction: SortDirection;
      readonly onDirection: (direction: SortDirection) => void;
      readonly isSet?: boolean;
      readonly onUnset?: () => void;
    };

/**
 * A sort section as a page's model builds it, without its title and
 * labels, such as the order of the query search.
 */
export type SortSectionData = Omit<
  Extract<FilterMenuSection, { kind: "sort" }>,
  "title" | "options"
> & {
  readonly options: readonly {
    readonly id: string;
    readonly direction: SortDirection;
    readonly onSelect: () => void;
  }[];
};

/**
 * A single section as a page's model builds it, without its title and
 * labels, such as the sort menu of the query search.
 */
export type SingleSectionData = Omit<
  Extract<FilterMenuSection, { kind: "single" }>,
  "title" | "options"
> & {
  readonly options: readonly {
    readonly id: string;
    readonly onSelect: () => void;
  }[];
};

/**
 * A section as a page's model builds it, without its title and labels,
 * such as one kept by the page's filter. An option may bring its own
 * label, such as the text of a filter the menu cannot show.
 */
export type SectionData =
  | SingleSectionData
  | SortSectionData
  | (Omit<
      Extract<FilterMenuSection, { kind: "multi" }>,
      "title" | "options"
    > & {
      readonly options: readonly {
        readonly id: string;
        readonly label?: string;
      }[];
    });

/**
 * A dates section as a page's model builds it, without its title and
 * labels, such as one of the query search.
 */
export type DateSectionData = Omit<
  Extract<FilterMenuSection, { kind: "dates" }>,
  "title" | "presets" | "fromLabel" | "toLabel"
> & {
  readonly presets: readonly {
    readonly id: string;
    readonly isSelected: boolean;
    readonly onSelect: () => void;
  }[];
};

/**
 * Dates sections with their titles looked up by ID and the shared labels
 * of their quick ranges, by ID, and fields.
 */
export function labelledDateSections(
  sections: readonly DateSectionData[],
  titles: Readonly<Record<string, string>>,
  labels: {
    readonly presets: Readonly<Record<string, string>>;
    readonly from: string;
    readonly to: string;
  },
): readonly FilterMenuSection[] {
  return sections.map((section) => ({
    ...section,
    title: titles[section.id] ?? section.id,
    presets: section.presets.map((preset) => ({
      ...preset,
      label: labels.presets[preset.id] ?? preset.id,
    })),
    fromLabel: labels.from,
    toLabel: labels.to,
  }));
}

/**
 * Sections with their titles and option labels looked up by ID. An option
 * without an entry keeps its own label, else gets other, such as
 * "Benutzerdefiniert" for an order no option names, else its ID.
 */
export function labelledSections(
  sections: readonly SectionData[],
  titles: Readonly<Record<string, string>>,
  labels: Readonly<Record<string, string>>,
  other?: string,
): readonly FilterMenuSection[] {
  const label = (option: { readonly id: string; readonly label?: string }) =>
    labels[option.id] ?? option.label ?? other ?? option.id;
  return sections.map((section): FilterMenuSection => {
    const title = titles[section.id] ?? section.id;
    if (section.kind === "sort") {
      return {
        ...section,
        title,
        options: section.options.map((option) => ({
          ...option,
          label: label(option),
        })),
      };
    }
    if (section.kind === "single") {
      return {
        ...section,
        title,
        options: section.options.map((option) => ({
          ...option,
          label: label(option),
        })),
      };
    }
    return {
      ...section,
      title,
      options: section.options.map((option) => ({
        ...option,
        label: label(option),
      })),
    };
  });
}

/**
 * The words of a menu's values: a multi section with every option chosen,
 * such as "Alle", or several, such as "3 ausgewählt", and the two sort
 * directions, such as "Aufsteigend" and "Absteigend".
 */
export type SectionValueLabels = {
  readonly all?: string;
  readonly selected?: (count: number) => string;
  readonly directions?: { readonly asc: string; readonly desc: string };
};

/**
 * A section's value as its tag and its menu row show it: one chosen
 * option's name or how many are chosen, never the list; a quick range's
 * name or a date filter as typed; a sort's field, with the direction
 * where it differs from the field's natural one.
 */
export function sectionValue(
  section: FilterMenuSection,
  labels: SectionValueLabels,
): string {
  switch (section.kind) {
    case "multi": {
      const chosen = section.options.filter((option) =>
        section.selectedIds.includes(option.id),
      );
      const isAll =
        chosen.length > 1 && chosen.length === section.options.length;
      if (isAll && labels.all !== undefined) {
        return labels.all;
      }
      return chosen.length === 1 || labels.selected === undefined
        ? chosen.map((option) => option.label).join(", ")
        : labels.selected(chosen.length);
    }
    case "dates":
      return (
        section.presets.find((preset) => preset.isSelected)?.label ??
        section.value
      );
    case "single":
      return (
        section.options.find((option) => option.id === section.selectedId)
          ?.label ?? ""
      );
    case "sort": {
      const field = section.options.find(
        (option) => option.id === section.selectedId,
      );
      const direction = labels.directions?.[section.direction];
      return field === undefined ||
        field.direction === section.direction ||
        direction === undefined
        ? (field?.label ?? "")
        : `${field.label}, ${direction.toLocaleLowerCase()}`;
    }
  }
}

/**
 * The filter menu of a list from its sections: one row per section with
 * its name and value, the filters first, then below a line the ways of
 * showing, such as the grouping and the order, and a reset that returns
 * every section to its default. A click on a row or Arrow Right shows
 * the section in the menu's place, the same controls a tag opens, with a
 * navigation bar as on iOS whose "‹ Filter" goes back, as does Escape; the
 * arrow keys move between the rows. In a window too narrow for the
 * sidebar the menu is a sheet with the same two steps. The button counts
 * the sections that differ from their default, the filters that apply;
 * one that only says how the list shows, such as the order, only enables
 * the reset (PRD 011). hasWarning marks the button while a part of a
 * search does not apply. done names the button that closes the sheet on
 * a phone. isOpen and onOpenChange control whether it is open, openId
 * and onOpenIdChange which section shows in its place, null for the
 * rows, such as a tag's section on a phone.
 */
export function OrgFilterMenu(props: {
  label: string;
  selectAll: string;
  only: string;
  optionSearch?: OptionSearchLabels;
  values?: SectionValueLabels;
  sections: readonly FilterMenuSection[];
  reset: { label: string; onReset: () => void };
  hasWarning?: boolean;
  done?: string;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  openId?: string | null;
  onOpenIdChange?: (id: string | null) => void;
}): ReactElement {
  const changed = props.sections.filter(isChanged);
  const [isOpenHere, setOpenHere] = useState(false);
  const isOpen = props.isOpen ?? isOpenHere;
  const [openIdHere, setOpenIdHere] = useState<string | null>(null);
  const openId = props.openId === undefined ? openIdHere : props.openId;
  const setOpenId = props.onOpenIdChange ?? setOpenIdHere;
  // The latest setter, for the Escape listener below.
  const backToRows = useRef(() => setOpenId(null));
  backToRows.current = () => setOpenId(null);
  const [lastId, setLastId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // The focus starts on the first row, and as rows and section swap
  // places it moves with them: into the section, and back to the row it
  // came from. The panel mounts after it opens, so this waits a frame.
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      const list = listRef.current;
      const target =
        (openId === null && lastId !== null
          ? list?.querySelector(`[data-row="${CSS.escape(lastId)}"] button`)
          : undefined) ?? list?.querySelector("button");
      if (target instanceof HTMLElement) {
        target.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen, openId, lastId]);
  // Escape goes back to the rows while a section is open, wherever the
  // focus is in the menu, such as on the panel after "only" hid itself;
  // caught before the popover, which would close.
  useEffect(() => {
    if (openId === null) {
      return;
    }
    const back = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        event.preventDefault();
        backToRows.current();
      }
    };
    window.addEventListener("keydown", back, true);
    return () => window.removeEventListener("keydown", back, true);
  }, [openId]);
  const setOpen = (next: boolean) => {
    if (!next) {
      setOpenId(null);
      setLastId(null);
    }
    (props.onOpenChange ?? setOpenHere)(next);
  };
  const open = props.sections.find((section) => section.id === openId);
  const filters = props.sections.filter(
    (section) => section.kind !== "single" && section.kind !== "sort",
  );
  const ways = props.sections.filter(
    (section) => section.kind === "single" || section.kind === "sort",
  );
  const row = (section: FilterMenuSection) => (
    <div key={section.id} data-row={section.id}>
      <AtomMenuRow
        name={section.title}
        value={sectionValue(section, props.values ?? {})}
        isChanged={isChanged(section)}
        onPress={() => {
          setLastId(section.id);
          setOpenId(section.id);
        }}
      />
    </div>
  );
  return (
    <MolFilterMenu
      label={props.label}
      changed={
        changed.filter(
          (section) =>
            (section.kind !== "single" || section.showsOnly !== true) &&
            section.kind !== "sort",
        ).length
      }
      count={props.sections.length}
      isResettable={changed.length > 0}
      hasWarning={props.hasWarning ?? false}
      reset={props.reset}
      {...(props.done === undefined ? {} : { done: props.done })}
      isOpen={isOpen}
      onOpenChange={setOpen}
    >
      {open === undefined ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: the arrow keys move between the row buttons inside; the wrapper itself is no control.
        <div
          ref={listRef}
          className={menuRows}
          onKeyDown={(event) => moveBetweenRows(event)}
        >
          {filters.length > 0 && (
            <div className={menuGroup}>{filters.map(row)}</div>
          )}
          {filters.length > 0 && ways.length > 0 && (
            <div className={rowSeparator} />
          )}
          {ways.length > 0 && <div className={menuGroup}>{ways.map(row)}</div>}
          <div className={resetRow}>
            <div className={rowSeparator} />
            <AtomMenuRow
              name={props.reset.label}
              isDisabled={changed.length === 0}
              onPress={props.reset.onReset}
            />
          </div>
        </div>
      ) : (
        <div ref={listRef} className={openSection}>
          {filterSection(open, props, {
            label: props.label,
            onPress: () => setOpenId(null),
          })}
        </div>
      )}
    </MolFilterMenu>
  );
}

/** Moves the focus to the row above or below with the arrow keys. */
function moveBetweenRows(event: KeyboardEvent<HTMLDivElement>): void {
  const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
  if (step === 0) {
    return;
  }
  const rows = [...event.currentTarget.querySelectorAll("button")];
  const index = rows.indexOf(document.activeElement as HTMLButtonElement);
  rows[(index + step + rows.length) % rows.length]?.focus();
  event.preventDefault();
}

/**
 * The words of a long option list's search: its field, named after the
 * section's title, such as "Semester suchen", and the button that shows
 * the rest, such as "Weitere anzeigen (285)".
 */
export type OptionSearchLabels = {
  readonly label: (title: string) => string;
  readonly more: (count: number) => string;
};

/**
 * The controls of one section of a filter: checkboxes with "select all"
 * and "only" for a multi section, with a search for a long list when
 * optionSearch is given, ticked rows for a single section. The filter
 * menu shows every section this way, and a filter tag its own; with
 * back, the section heads a navigation bar that goes back.
 */
export function filterSection(
  section: FilterMenuSection,
  labels: {
    readonly selectAll: string;
    readonly only: string;
    readonly optionSearch?: OptionSearchLabels;
    readonly values?: SectionValueLabels;
  },
  back?: { readonly label: string; readonly onPress: () => void },
): ReactElement {
  const backProp = back === undefined ? {} : { back };
  if (section.kind === "sort") {
    const directions = labels.values?.directions ?? {
      asc: "asc",
      desc: "desc",
    };
    return (
      <div key={section.id} data-section={section.id}>
        <MolFilterSortSelect
          title={section.title}
          {...backProp}
          options={section.options}
          selectedId={section.selectedId}
          onChange={(id) =>
            section.options.find((option) => option.id === id)?.onSelect()
          }
          direction={section.direction}
          directions={directions}
          directionTitle={`${directions.asc} / ${directions.desc}`}
          onDirection={section.onDirection}
        />
      </div>
    );
  }
  if (section.kind === "dates") {
    const selected = section.presets.find((preset) => preset.isSelected);
    return (
      <div key={section.id} className={noted} data-section={section.id}>
        <MolFilterSingleSelect
          title={section.title}
          {...backProp}
          options={section.presets}
          selectedId={selected?.id ?? ""}
          onChange={(id) =>
            section.presets.find((preset) => preset.id === id)?.onSelect()
          }
        />
        <div className={dateFields}>
          <MolDateField
            label={section.fromLabel}
            value={section.from ?? ""}
            onChange={(from) => section.onRange(from, section.to ?? "")}
          />
          <MolDateField
            label={section.toLabel}
            value={section.to ?? ""}
            onChange={(to) => section.onRange(section.from ?? "", to)}
          />
        </div>
      </div>
    );
  }
  return section.kind === "multi" ? (
    <div key={section.id} className={noted} data-section={section.id}>
      {section.note !== undefined && (
        <AtomText text={section.note} font="body-small" color="muted" />
      )}
      <MolFilterMultiSelect
        key={section.id}
        title={section.title}
        {...backProp}
        options={section.options.map((option) => ({
          id: option.id,
          label:
            option.count === undefined
              ? option.label
              : `${option.label} (${option.count})`,
          ...(option.matches === undefined ? {} : { matches: option.matches }),
        }))}
        selectedIds={section.selectedIds}
        onChange={section.onChange}
        selectAll={labels.selectAll}
        only={labels.only}
        {...(labels.optionSearch === undefined
          ? {}
          : { search: labels.optionSearch })}
        isSearchable={section.isSearchable ?? false}
      />
    </div>
  ) : (
    <div key={section.id} data-section={section.id}>
      <MolFilterSingleSelect
        title={section.title}
        {...backProp}
        options={section.options}
        selectedId={section.selectedId}
        onChange={(id) =>
          section.options.find((option) => option.id === id)?.onSelect()
        }
      />
    </div>
  );
}

/** Whether a section differs from its default, so it filters or sorts. */
export function isChanged(section: FilterMenuSection): boolean {
  switch (section.kind) {
    case "single":
      return (
        (section.defaultId ?? section.options[0]?.id) !== section.selectedId
      );
    case "multi":
      return (
        section.selectedIds.length !== section.defaultIds.length ||
        section.defaultIds.some((id) => !section.selectedIds.includes(id))
      );
    case "dates":
      return section.value !== "";
    case "sort": {
      const defaultId = section.defaultId ?? section.options[0]?.id;
      const field = section.options.find(
        (option) => option.id === section.selectedId,
      );
      return (
        defaultId !== section.selectedId ||
        field?.direction !== section.direction
      );
    }
  }
}

/** What a page passes to OrgFilterMenu, such as from a function that builds it. */
export type FilterMenuProps = Parameters<typeof OrgFilterMenu>[0];
