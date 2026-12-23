import { type ComponentProps, type ReactElement, useState } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { AtomFilterMenu } from "../../atoms/filter-menu/atom-filter-menu.tsx";
import {
  AtomHighlightedText,
  type HighlightRange,
} from "../../atoms/highlighted-text/atom-highlighted-text.tsx";
import { AtomListOption } from "../../atoms/list-option/atom-list-option.tsx";
import { AtomMenu, type MenuAction } from "../../atoms/menu/atom-menu.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  dropTarget,
  empty,
  filterBar,
  filtered,
  entry,
  firstLine,
  item,
  placeholder,
  placeholderDetail,
  placeholderLabel,
  selectableList,
  staticList,
} from "./org-item-list.css.ts";

/**
 * One entry of an item list: what it shows and the ID it reports.
 */
export type ItemListItem = {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
  /**
   * The parts of the label to emphasise, such as those that matched a
   * search, as [start, end) ranges in UTF-16 code units. Shown on
   * entries that can be chosen.
   */
  readonly highlights?: readonly HighlightRange[];
  /**
   * Whether the highlights are only a guess, such as a word spelled or
   * sounding alike; they then show in the guess look.
   */
  readonly isGuess?: boolean;
  /** Whether the label is crossed out, such as for something called off. */
  readonly isStruck?: boolean;
  /** Short status marks, such as Gesperrt, shown at the end of the first line. */
  readonly badges?: readonly {
    readonly label: string;
    readonly tone: BadgeToneRole;
  }[];
  /**
   * Actions of this entry, such as Edit and Remove, in a menu at the end
   * of its row. The label names the menu, such as "Aktionen für Fux".
   */
  readonly actions?: {
    readonly label: string;
    readonly groups: readonly (readonly MenuAction[])[];
  };
};

/**
 * The filter menu of an item list: its sections, each with a default
 * first option, and the action that resets them.
 */
export type ItemListFilter = ComponentProps<typeof AtomFilterMenu>;

/**
 * A list of entries with an optional second line each. With onSelect,
 * every entry can be chosen and the selected one is marked as current, as
 * the master list of a master-detail page. With action, every entry gets
 * a quiet button, such as Edit, and secondaryAction a second one, such as
 * Remove; an entry's actions show in a menu at the end of its row
 * instead. With onMove, selectable entries can be
 * dragged to a new place, or moved with Alt and the arrow keys; onMove
 * gets the entry and its new index. An entry's badges show at the end of
 * its first line. emptyText shows while there are none. With filter, a
 * filter menu sits above the entries, also while none match.
 * With loadingLabel, the list shows placeholder rows instead of its
 * entries and reads the label, such as "Lädt …", to assistive technology.
 */
export function OrgItemList(props: {
  label: string;
  items: readonly ItemListItem[];
  emptyText: string;
  selectedId?: string;
  onSelect?: (id: string) => void;
  action?: { label: string; onPress: (id: string) => void };
  secondaryAction?: { label: string; onPress: (id: string) => void };
  onMove?: (id: string, toIndex: number) => void;
  loadingLabel?: string;
  filter?: ItemListFilter;
}): ReactElement {
  const list = <Entries {...props} />;
  if (props.filter === undefined || props.loadingLabel !== undefined) {
    return list;
  }
  return (
    <div className={filtered}>
      <div className={filterBar}>
        <AtomFilterMenu {...props.filter} />
      </div>
      {list}
    </div>
  );
}

function Entries(props: Parameters<typeof OrgItemList>[0]): ReactElement {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  if (props.loadingLabel !== undefined) {
    return (
      <ul className={selectableList} aria-label={props.label} aria-busy="true">
        {placeholderRows.map((row) => (
          <li key={row} className={placeholder}>
            <div className={placeholderLabel}>
              <AtomSkeleton
                shape="line"
                label={row === 0 ? props.loadingLabel : undefined}
              />
            </div>
            <div className={placeholderDetail}>
              <AtomSkeleton shape="line" />
            </div>
          </li>
        ))}
      </ul>
    );
  }
  if (props.items.length === 0) {
    return (
      <div className={empty}>
        <AtomText text={props.emptyText} font="body" color="muted" />
      </div>
    );
  }
  const { onSelect, action, secondaryAction, onMove } = props;
  const canMove = onSelect !== undefined && onMove !== undefined;
  const lastIndex = props.items.length - 1;
  return (
    <ul
      className={onSelect === undefined ? staticList : selectableList}
      aria-label={props.label}
    >
      {props.items.map((listItem, index) => (
        <li
          key={listItem.id}
          className={`${item} ${overIndex === index ? dropTarget : ""}`}
          draggable={canMove}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            setDraggedId(listItem.id);
          }}
          onDragOver={(event) => {
            if (draggedId !== null) {
              event.preventDefault();
              setOverIndex(index);
            }
          }}
          onDragLeave={() => setOverIndex(null)}
          onDrop={(event) => {
            event.preventDefault();
            if (draggedId !== null && draggedId !== listItem.id) {
              onMove?.(draggedId, index);
            }
            setDraggedId(null);
            setOverIndex(null);
          }}
          onDragEnd={() => {
            setDraggedId(null);
            setOverIndex(null);
          }}
        >
          {onSelect === undefined ? (
            <div className={entry}>
              <div className={firstLine}>
                <AtomText
                  text={listItem.label}
                  font="body"
                  isStruck={listItem.isStruck}
                />
                {badges(listItem)}
              </div>
              {listItem.detail !== undefined && (
                <AtomText
                  text={listItem.detail}
                  font="body-small"
                  color="muted"
                />
              )}
            </div>
          ) : (
            <AtomListOption
              label={
                listItem.highlights === undefined ? (
                  listItem.label
                ) : (
                  <AtomHighlightedText
                    text={listItem.label}
                    highlights={listItem.highlights}
                    look={listItem.isGuess === true ? "guess" : "match"}
                  />
                )
              }
              detail={listItem.detail}
              isStruck={listItem.isStruck}
              end={badges(listItem)}
              isSelected={listItem.id === props.selectedId}
              onPress={() => onSelect(listItem.id)}
              onMove={
                onMove === undefined
                  ? undefined
                  : (direction) => {
                      const target = direction === "up" ? index - 1 : index + 1;
                      if (target >= 0 && target <= lastIndex) {
                        onMove(listItem.id, target);
                      }
                    }
              }
            />
          )}
          {action !== undefined && (
            <AtomButton
              label={action.label}
              appearance="quiet"
              onPress={() => action.onPress(listItem.id)}
            />
          )}
          {secondaryAction !== undefined && (
            <AtomButton
              label={secondaryAction.label}
              appearance="quiet"
              onPress={() => secondaryAction.onPress(listItem.id)}
            />
          )}
          {listItem.actions !== undefined && (
            <AtomMenu
              label={listItem.actions.label}
              groups={listItem.actions.groups}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

function badges(listItem: ItemListItem): ReactElement[] | undefined {
  return listItem.badges?.map((badge) => (
    <AtomBadge key={badge.label} label={badge.label} tone={badge.tone} />
  ));
}

// Enough rows to fill the list column on most screens while it loads.
const placeholderRows = [0, 1, 2, 3, 4];
