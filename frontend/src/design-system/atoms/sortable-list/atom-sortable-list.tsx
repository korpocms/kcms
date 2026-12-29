import type { ReactElement, ReactNode } from "react";
import {
  Button,
  DropIndicator,
  GridList,
  GridListItem,
  useDragAndDrop,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { reorderedIndex } from "../table/reordered-index.ts";
import {
  detail,
  dropIndicator,
  end,
  firstLine,
  handle,
  handleGlyph,
  label,
  list,
  row,
  text,
} from "./atom-sortable-list.css.ts";

/**
 * An entry of a sortable list: its label, an optional second line, a mark
 * such as a badge behind the label, and controls at the end of the row.
 * An entry that is not selectable can still be moved.
 */
export type SortableListEntry = {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
  readonly mark?: ReactNode;
  readonly end?: ReactNode;
  readonly isSelectable: boolean;
};

/**
 * A list whose order matters, one row per entry. A row is dragged to a
 * new place by pointer or touch, or from the keyboard and by screen
 * readers through its handle; onMove gets the entry and its new index, and
 * the caller reorders the entries. Pressing a row selects it, such as to
 * open it beside the list. The arrow keys lead from row to row and to the
 * controls of a row.
 */
export function AtomSortableList(props: {
  label: string;
  entries: readonly SortableListEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
}): ReactElement {
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ "text/plain": String(key) })),
    renderDropIndicator: (target) => (
      <DropIndicator target={target} className={dropIndicator} />
    ),
    onReorder: (event) => {
      const id = String([...event.keys][0]);
      const toIndex = reorderedIndex(
        props.entries.map((entry) => entry.id),
        id,
        String(event.target.key),
        event.target.dropPosition,
      );
      if (toIndex !== null) {
        props.onMove(id, toIndex);
      }
    },
  });
  return (
    <GridList
      className={list}
      aria-label={props.label}
      dragAndDropHooks={dragAndDropHooks}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={props.selectedId === null ? [] : [props.selectedId]}
      disabledKeys={props.entries
        .filter((entry) => !entry.isSelectable)
        .map((entry) => entry.id)}
      disabledBehavior="selection"
      onSelectionChange={(keys) => {
        const [selected] = keys;
        if (selected !== undefined) {
          props.onSelect(String(selected));
        }
      }}
    >
      {props.entries.map((entry) => (
        <GridListItem
          key={entry.id}
          id={entry.id}
          textValue={
            entry.detail === undefined
              ? entry.label
              : `${entry.label}, ${entry.detail}`
          }
          className={row}
        >
          <Button slot="drag" className={handle}>
            <svg className={handleGlyph} {...glyphSvgProps(glyphs.grip)} />
          </Button>
          <div className={text}>
            <div className={firstLine}>
              <span className={label}>{entry.label}</span>
              {entry.mark}
            </div>
            {entry.detail !== undefined && (
              <span className={detail}>{entry.detail}</span>
            )}
          </div>
          {entry.end !== undefined && <div className={end}>{entry.end}</div>}
        </GridListItem>
      ))}
    </GridList>
  );
}
