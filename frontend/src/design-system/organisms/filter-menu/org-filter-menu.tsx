import type { ReactElement } from "react";
import { MolFilterMenu } from "../../molecules/filter-menu/mol-filter-menu.tsx";
import { MolFilterMultiSelect } from "../../molecules/filter-multi-select/mol-filter-multi-select.tsx";
import { MolFilterSingleSelect } from "../../molecules/filter-single-select/mol-filter-single-select.tsx";

/**
 * One section of a filter menu. A multi section picks which entries a
 * list shows: any number of its options, defaultIds when nothing is
 * filtered, never none. A single section picks one way to show them,
 * such as the grouping or the order; defaultId names its default, the
 * first option without it. Option ids must be unique within their
 * section.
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
      }[];
      readonly onChange: (ids: readonly string[]) => void;
    }
  | {
      readonly kind: "single";
      readonly id: string;
      readonly title: string;
      readonly selectedId: string;
      readonly defaultId?: string;
      readonly options: readonly {
        readonly id: string;
        readonly label: string;
        readonly onSelect: () => void;
      }[];
    };

/**
 * The filter menu of a list from its sections: checkboxes for each multi
 * section, with "select all" and "only", radio buttons for each single
 * section, and a reset that returns every section to its default. The
 * button counts the sections that differ from their default.
 */
export function OrgFilterMenu(props: {
  label: string;
  selectAll: string;
  only: string;
  sections: readonly FilterMenuSection[];
  reset: { label: string; onReset: () => void };
}): ReactElement {
  return (
    <MolFilterMenu
      label={props.label}
      changed={props.sections.filter(isChanged).length}
      count={props.sections.length}
      reset={props.reset}
    >
      {props.sections.map((section) =>
        section.kind === "multi" ? (
          <MolFilterMultiSelect
            key={section.id}
            title={section.title}
            options={section.options}
            selectedIds={section.selectedIds}
            onChange={section.onChange}
            selectAll={props.selectAll}
            only={props.only}
          />
        ) : (
          <MolFilterSingleSelect
            key={section.id}
            title={section.title}
            options={section.options}
            selectedId={section.selectedId}
            onChange={(id) =>
              section.options.find((option) => option.id === id)?.onSelect()
            }
          />
        ),
      )}
    </MolFilterMenu>
  );
}

function isChanged(section: FilterMenuSection): boolean {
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
  }
}

/** What a page passes to OrgFilterMenu, such as from a function that builds it. */
export type FilterMenuProps = Parameters<typeof OrgFilterMenu>[0];
