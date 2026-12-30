import type { ReactElement, ReactNode } from "react";
import {
  AtomTable,
  type AtomTableProps,
  type TableColumn,
  type TableRow,
} from "../../atoms/table/atom-table.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import type { DataTableState } from "./state/data-table-state.ts";

// ponytail: fixed count; let callers pass their page size if a short list
// jumps when it loads.
const PLACEHOLDER_ROWS = 5;

/**
 * A table of records with its loading and empty states. While loading it
 * keeps its headings and shows placeholder rows in their shape, so the
 * layout does not jump. It tells assistive technology that it is busy and
 * heads each placeholder row with the loading label. Sorting and
 * selection wait until the rows are loaded. When empty it
 * shows the empty content, such as an empty state with the action that
 * adds the first record, below its headings.
 */
export function OrgDataTable(
  props: Omit<AtomTableProps, "empty"> & {
    state: DataTableState;
    loadingLabel: string;
    empty: ReactNode;
  },
): ReactElement {
  switch (props.state) {
    case "loading":
      return (
        <div aria-busy="true">
          <AtomTable
            label={props.label}
            columns={props.columns}
            rows={placeholderRows(props.columns, props.loadingLabel)}
          />
        </div>
      );
    case "empty":
      return <AtomTable {...props} rows={[]} empty={props.empty} />;
    case "loaded":
      return <AtomTable {...props} />;
  }
}

// Each placeholder row heads itself with the loading label, so assistive
// technology reads why the row has no content yet.
function placeholderRows(
  columns: readonly TableColumn[],
  loadingLabel: string,
): readonly TableRow[] {
  const marked = columns.findIndex((column) => column.isRowHeader === true);
  const header = marked === -1 ? 0 : marked;
  return Array.from({ length: PLACEHOLDER_ROWS }, (_, index) => ({
    id: `placeholder-${index}`,
    cells: columns.map((column, index) => (
      <AtomSkeleton
        key={column.id}
        shape="line"
        label={index === header ? loadingLabel : undefined}
      />
    )),
  }));
}
