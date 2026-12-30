import type { ReactElement, ReactNode } from "react";
import {
  Button,
  Cell,
  Checkbox,
  Column,
  type Key,
  DropIndicator,
  Row,
  Table,
  TableBody,
  TableHeader,
  VisuallyHidden,
  useDragAndDrop,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  aligns,
  cell,
  checkbox,
  checkboxBox,
  checkboxGlyph,
  column,
  columnContent,
  container,
  detailCell,
  detailContent,
  detailRow,
  dragCell,
  dragHandle,
  dropIndicator,
  hiddenLabel,
  empty,
  row,
  selectionCell,
  sortGlyph,
  table,
  toggle,
  toggleCell,
  toggleGlyph,
} from "./atom-table.css.ts";
import { reorderedIndex } from "./reordered-index.ts";
import type { TableAlignRole } from "./roles/table-align-role.ts";
import type { TableSelectionRole } from "./roles/table-selection-role.ts";

/**
 * A column of a table: its id, its heading, where its content lines up,
 * and whether the table can be sorted by it. The row header, which names
 * each row for assistive technology, is the first column unless another
 * one is marked with isRowHeader, such as a name after a column of
 * colour bands.
 */
export type TableColumn = {
  readonly id: string;
  readonly label: string;
  readonly align?: TableAlignRole;
  readonly isSortable?: boolean;
  readonly isRowHeader?: boolean;
};

/**
 * A row of a table: its id and one cell per column, in column order. A
 * cell holds any content, such as a text, a badge, or a button. A row
 * with detail can be expanded to show it.
 */
export type TableRow = {
  readonly id: string;
  readonly cells: readonly ReactNode[];
  /** Shown in a full-width row under this row while it is expanded. */
  readonly detail?: ReactNode;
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
  expanded?: readonly string[];
  onExpandedChange?: (expanded: readonly string[]) => void;
  /**
   * The heading of the column of expand buttons, read only by assistive
   * technology, such as "Details". Required as soon as a row has detail.
   */
  detailLabel?: string;
  /** Moves a row to its new index; the caller reorders the rows. */
  onMove?: (id: string, toIndex: number) => void;
  /** Names the column of drag handles for assistive technology. */
  moveLabel?: string;
  empty?: ReactNode;
};

/**
 * A table of rows and columns, named by its label for assistive
 * technology. It is navigated with the arrow keys. The first column heads
 * its row. A sortable column sorts the table when its heading is pressed
 * and shows its direction; the caller sorts the rows. With selection,
 * rows are selected by pointer or keyboard, multiple ones through a
 * checkbox each and one for all. A row action runs when a row is pressed.
 * Rows with detail get a button in a leading column, headed by the
 * detail label, that expands them by pointer. The table is then a tree
 * grid: from the keyboard, the arrow keys right and left expand and
 * collapse the focused row, and the button stays out of the tab order.
 * The detail spans the whole width under its row and travels with it
 * when the caller sorts. It cannot be selected, and a row action does
 * not run for it. A table without any detail has no leading column.
 * With onMove, each row starts with a handle that drags it, by pointer or
 * keyboard, to a new place.
 * Without rows the table shows its empty content below the headings.
 */
export function AtomTable(props: AtomTableProps): ReactElement {
  const selection = props.selection ?? "none";
  const multiple = selection === "multiple";
  const marked = props.columns.findIndex((entry) => entry.isRowHeader === true);
  const rowHeaderIndex = marked === -1 ? 0 : marked;
  const expandable = props.rows.some((entry) => entry.detail !== undefined);
  const onMove = props.onMove;
  const columnCount =
    props.columns.length +
    (onMove === undefined ? 0 : 1) +
    (multiple ? 1 : 0) +
    (expandable ? 1 : 0);
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ "text/plain": String(key) })),
    renderDropIndicator: (target) => (
      <DropIndicator target={target} className={dropIndicator} />
    ),
    onReorder: (event) => {
      const id = String([...event.keys][0]);
      const toIndex = reorderedIndex(
        props.rows.map((entry) => entry.id),
        id,
        String(event.target.key),
        event.target.dropPosition,
      );
      if (toIndex !== null) {
        onMove?.(id, toIndex);
      }
    },
  });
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
        dragAndDropHooks={onMove === undefined ? undefined : dragAndDropHooks}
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
            : (key) => {
                if (!isDetailKey(key)) {
                  props.onRowAction?.(String(key));
                }
              }
        }
        treeColumn={expandable ? TOGGLE_COLUMN : undefined}
        expandedKeys={props.expanded}
        onExpandedChange={(keys) =>
          props.onExpandedChange?.([...keys].map(String))
        }
      >
        <TableHeader>
          {onMove !== undefined && (
            <Column className={`${column} ${dragCell}`}>
              <span className={hiddenLabel}>{props.moveLabel}</span>
            </Column>
          )}
          {multiple && (
            <Column className={`${column} ${selectionCell}`}>
              {selectionCheckbox()}
            </Column>
          )}
          {expandable && (
            <Column id={TOGGLE_COLUMN} className={`${column} ${toggleCell}`}>
              <VisuallyHidden>{props.detailLabel}</VisuallyHidden>
            </Column>
          )}
          {props.columns.map((entry, index) => (
            <Column
              key={entry.id}
              id={entry.id}
              isRowHeader={index === rowHeaderIndex}
              allowsSorting={entry.isSortable}
              className={`${column} ${alignOf(index)}`}
            >
              {({ allowsSorting, sortDirection }) => (
                <span className={columnContent}>
                  {entry.label}
                  {allowsSorting && (
                    <svg
                      className={sortGlyph}
                      {...glyphSvgProps(
                        sortDirection === "ascending"
                          ? glyphs.chevronUp
                          : sortDirection === "descending"
                            ? glyphs.chevronDown
                            : glyphs.chevronUpDown,
                      )}
                    />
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
              {onMove !== undefined && (
                <Cell className={`${cell} ${dragCell}`}>
                  <Button slot="drag" className={dragHandle}>
                    <svg {...glyphSvgProps(glyphs.chevronUpDown)} />
                  </Button>
                </Cell>
              )}
              {multiple && (
                <Cell className={`${cell} ${selectionCell}`}>
                  {selectionCheckbox()}
                </Cell>
              )}
              {expandable && (
                <Cell className={`${cell} ${toggleCell}`}>
                  {({ isExpanded }) =>
                    entry.detail !== undefined && expandButton(isExpanded)
                  }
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
              {entry.detail !== undefined && (
                <Row
                  id={detailKey(entry.id)}
                  className={detailRow}
                  isDisabled
                  disabledBehavior="selection"
                >
                  <Cell className={detailCell} colSpan={columnCount}>
                    <div className={detailContent}>{entry.detail}</div>
                  </Cell>
                </Row>
              )}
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
          {(isIndeterminate || isSelected) && (
            <svg
              className={checkboxGlyph}
              {...glyphSvgProps(
                isIndeterminate ? glyphs.minus : glyphs.check,
                "3",
              )}
            />
          )}
        </span>
      )}
    </Checkbox>
  );
}

/**
 * The id of the leading column that holds the expand buttons. The prefix
 * keeps it apart from the ids of a caller's columns.
 */
const TOGGLE_COLUMN = "atom-table:expand";

/**
 * The prefix of the id of a row that shows the detail of a row.
 */
const DETAIL_PREFIX = "atom-table:detail:";

/**
 * The id of the row that shows the detail of a row.
 */
function detailKey(id: string): string {
  return `${DETAIL_PREFIX}${id}`;
}

/**
 * Whether a row id belongs to the row of a detail.
 */
function isDetailKey(key: Key): boolean {
  return String(key).startsWith(DETAIL_PREFIX);
}

/**
 * The button that expands a row or collapses it again. Its label comes
 * from the table in the locale of the app and names the row.
 */
function expandButton(isExpanded: boolean): ReactElement {
  return (
    <Button slot="chevron" className={toggle} aria-expanded={isExpanded}>
      <svg
        className={toggleGlyph}
        {...glyphSvgProps(
          isExpanded ? glyphs.chevronDown : glyphs.chevronRight,
        )}
      />
    </Button>
  );
}
