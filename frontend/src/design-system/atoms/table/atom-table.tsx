import { createElement, type ReactElement, type ReactNode } from "react";
import {
  Cell,
  Checkbox,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader,
} from "react-aria-components";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  aligns,
  cell,
  checkbox,
  checkboxBox,
  checkboxGlyph,
  column,
  columnContent,
  container,
  empty,
  header,
  row,
  selectionCell,
  sortGlyph,
  table,
} from "./atom-table.css.ts";
import type { TableAlignRole } from "./roles/table-align-role.ts";
import type { TableSelectionRole } from "./roles/table-selection-role.ts";

/**
 * A column of a table: its id, its heading, where its content lines up,
 * and whether the table can be sorted by it.
 */
export type TableColumn = {
  readonly id: string;
  readonly label: string;
  readonly align?: TableAlignRole;
  readonly isSortable?: boolean;
};

/**
 * A row of a table: its id and one cell per column, in column order. A
 * cell holds any content, such as a text, a badge, or a button.
 */
export type TableRow = {
  readonly id: string;
  readonly cells: readonly ReactNode[];
};

/**
 * The column a table is sorted by, and in which direction.
 */
export type TableSort = {
  readonly column: string;
  readonly direction: "ascending" | "descending";
};

/**
 * The props of AtomTable.
 */
export type AtomTableProps = {
  label: string;
  columns: readonly TableColumn[];
  rows: readonly TableRow[];
  sort?: TableSort;
  onSortChange?: (sort: TableSort) => void;
  selection?: TableSelectionRole;
  selected?: readonly string[];
  onSelectionChange?: (selected: readonly string[]) => void;
  onRowAction?: (id: string) => void;
  empty?: ReactNode;
};

/**
 * A table of rows and columns, named by its label for assistive
 * technology. It is navigated with the arrow keys. The first column heads
 * its row. A sortable column sorts the table when its heading is pressed
 * and shows its direction; the caller sorts the rows. With selection,
 * rows are selected by pointer or keyboard, multiple ones through a
 * checkbox each and one for all. A row action runs when a row is pressed.
 * Without rows the table shows its empty content below the headings.
 */
export function AtomTable(props: AtomTableProps): ReactElement {
  const selection = props.selection ?? "none";
  const multiple = selection === "multiple";
  const alignOf = (index: number): string =>
    aligns[props.columns[index]?.align ?? "start"];
  return (
    <div className={container}>
      <Table
        className={table}
        aria-label={props.label}
        sortDescriptor={props.sort}
        onSortChange={(sort) =>
          props.onSortChange?.({
            column: String(sort.column),
            direction: sort.direction,
          })
        }
        selectionMode={selection}
        selectedKeys={props.selected}
        onSelectionChange={(keys) =>
          props.onSelectionChange?.(
            keys === "all"
              ? props.rows.map((entry) => entry.id)
              : [...keys].map(String),
          )
        }
        onRowAction={
          props.onRowAction === undefined
            ? undefined
            : (key) => props.onRowAction?.(String(key))
        }
      >
        <TableHeader className={header}>
          {multiple && (
            <Column className={`${column} ${selectionCell}`}>
              {selectionCheckbox()}
            </Column>
          )}
          {props.columns.map((entry, index) => (
            <Column
              key={entry.id}
              id={entry.id}
              isRowHeader={index === 0}
              allowsSorting={entry.isSortable}
              className={`${column} ${alignOf(index)}`}
            >
              {({ allowsSorting, sortDirection }) => (
                <span className={columnContent}>
                  {entry.label}
                  {allowsSorting &&
                    glyphSvg(
                      sortDirection === "ascending"
                        ? glyphs.chevronUp
                        : sortDirection === "descending"
                          ? glyphs.chevronDown
                          : glyphs.chevronUpDown,
                      sortGlyph,
                    )}
                </span>
              )}
            </Column>
          ))}
        </TableHeader>
        <TableBody
          renderEmptyState={() => <div className={empty}>{props.empty}</div>}
        >
          {props.rows.map((entry) => (
            <Row key={entry.id} id={entry.id} className={row}>
              {multiple && (
                <Cell className={`${cell} ${selectionCell}`}>
                  {selectionCheckbox()}
                </Cell>
              )}
              {entry.cells.map((content, index) => (
                <Cell
                  key={props.columns[index]?.id ?? index}
                  className={`${cell} ${alignOf(index)}`}
                >
                  {content}
                </Cell>
              ))}
            </Row>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * The checkbox that selects a row, or all rows in the heading. Its label
 * comes from the table in the locale of the app.
 */
function selectionCheckbox(): ReactElement {
  return (
    <Checkbox slot="selection" className={checkbox}>
      {({ isSelected, isIndeterminate }) => (
        <span className={checkboxBox}>
          {isIndeterminate
            ? glyphSvg(glyphs.minus, checkboxGlyph)
            : isSelected && glyphSvg(glyphs.check, checkboxGlyph)}
        </span>
      )}
    </Checkbox>
  );
}

/**
 * A decorative glyph; the text or state next to it says what it means.
 */
function glyphSvg(glyph: IconGlyph, className: string): ReactElement {
  return (
    // The 24 × 24 grid and the round strokes of width 2 belong to the
    // drawings of the glyphs.
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
    >
      {glyph.nodes.map(([element, attributes]) =>
        createElement(element, {
          key: JSON.stringify(attributes),
          ...attributes,
        }),
      )}
    </svg>
  );
}
