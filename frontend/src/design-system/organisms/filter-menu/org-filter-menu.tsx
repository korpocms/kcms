import type { ReactElement } from "react";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolFilterMenu } from "../../molecules/filter-menu/mol-filter-menu.tsx";
import { MolFilterMultiSelect } from "../../molecules/filter-multi-select/mol-filter-multi-select.tsx";
import { MolFilterSingleSelect } from "../../molecules/filter-single-select/mol-filter-single-select.tsx";
import { MolDateField } from "../../molecules/date-field/mol-date-field.tsx";
import { dateFields, noted } from "./org-filter-menu.css.ts";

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
 * note, when given, is a line above a multi section's options, such as
 * "beginnt mit „bur“". A dates section filters by days: quick ranges
 * such as "Heute", and from and to fields as YYYY-MM-DD; value is its
 * filter as the tag shows it, such as "nach 2025", empty while unset.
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
      }[];
      readonly onChange: (ids: readonly string[]) => void;
      readonly isSet?: boolean;
      readonly onUnset?: () => void;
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
 * The filter menu of a list from its sections: checkboxes for each multi
 * section, with "select all" and "only", radio buttons for each single
 * section, and a reset that returns every section to its default. The
 * button counts the sections that differ from their default, the
 * filters that apply; one that only says how the list shows, such as the
 * order, only enables the reset (PRD 011). hasWarning marks the button while a part of a search does not
 * apply. done names the button that closes the sheet on a phone.
 * isOpen, onOpenChange, and focusedId work as in MolFilterMenu.
 */
export function OrgFilterMenu(props: {
  label: string;
  selectAll: string;
  only: string;
  sections: readonly FilterMenuSection[];
  reset: { label: string; onReset: () => void };
  hasWarning?: boolean;
  done?: string;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  focusedId?: string;
}): ReactElement {
  const changed = props.sections.filter(isChanged);
  return (
    <MolFilterMenu
      label={props.label}
      changed={
        changed.filter(
          (section) => section.kind !== "single" || section.showsOnly !== true,
        ).length
      }
      count={props.sections.length}
      isResettable={changed.length > 0}
      hasWarning={props.hasWarning ?? false}
      reset={props.reset}
      {...(props.done === undefined ? {} : { done: props.done })}
      {...(props.isOpen === undefined ? {} : { isOpen: props.isOpen })}
      {...(props.onOpenChange === undefined
        ? {}
        : { onOpenChange: props.onOpenChange })}
      {...(props.focusedId === undefined ? {} : { focusedId: props.focusedId })}
    >
      {props.sections.map((section) =>
        filterSection(section, props.selectAll, props.only),
      )}
    </MolFilterMenu>
  );
}

/**
 * The controls of one section of a filter: checkboxes with "select all"
 * and "only" for a multi section, radio buttons for a single section. The
 * filter menu shows every section this way, and a filter tag its own.
 */
export function filterSection(
  section: FilterMenuSection,
  selectAll: string,
  only: string,
): ReactElement {
  if (section.kind === "dates") {
    const selected = section.presets.find((preset) => preset.isSelected);
    return (
      <div key={section.id} className={noted} data-section={section.id}>
        <MolFilterSingleSelect
          title={section.title}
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
        options={section.options.map((option) => ({
          id: option.id,
          label:
            option.count === undefined
              ? option.label
              : `${option.label} (${option.count})`,
        }))}
        selectedIds={section.selectedIds}
        onChange={section.onChange}
        selectAll={selectAll}
        only={only}
      />
    </div>
  ) : (
    <div key={section.id} data-section={section.id}>
      <MolFilterSingleSelect
        title={section.title}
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
  }
}

/** What a page passes to OrgFilterMenu, such as from a function that builds it. */
export type FilterMenuProps = Parameters<typeof OrgFilterMenu>[0];
