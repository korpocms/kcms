import type { ReactElement } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomMenu } from "../../atoms/menu/atom-menu.tsx";
import { AtomSortableList } from "../../atoms/sortable-list/atom-sortable-list.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";

/**
 * A row of a sortable list: what it is, an optional second line that
 * tells it from others of its kind, and an optional badge, such as for an
 * error in it. actionsLabel names its menu, such as "Aktionen für 2.
 * Galerie". A row that is not editable can only be moved and removed.
 */
export type SortableListRow = {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
  readonly badge?: { readonly label: string; readonly tone: BadgeToneRole };
  readonly actionsLabel: string;
  readonly isEditable: boolean;
};

/**
 * Things whose order matters, such as the blocks of a page, as short rows
 * that are edited elsewhere, such as in a record panel. A row is dragged
 * to a new place, or moved one place by its menu, which also removes it.
 * Pressing the row or its edit button calls onEdit; the row with
 * selectedId is marked as the one being edited. The caller reorders and
 * removes the rows. emptyText shows while there are none.
 */
export function OrgSortableList(props: {
  label: string;
  emptyText: string;
  rows: readonly SortableListRow[];
  selectedId: string | null;
  editLabel: string;
  moveUpLabel: string;
  moveDownLabel: string;
  removeLabel: string;
  onEdit: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onRemove: (id: string) => void;
}): ReactElement {
  if (props.rows.length === 0) {
    return <AtomText text={props.emptyText} font="body" color="muted" />;
  }
  return (
    <AtomSortableList
      label={props.label}
      selectedId={props.selectedId}
      onSelect={props.onEdit}
      onMove={props.onMove}
      entries={props.rows.map((row, index) => ({
        id: row.id,
        label: row.label,
        detail: row.detail,
        isSelectable: row.isEditable,
        mark: row.badge && (
          <AtomBadge label={row.badge.label} tone={row.badge.tone} />
        ),
        end: (
          <>
            {row.isEditable && (
              <AtomButton
                label={props.editLabel}
                appearance="quiet"
                onPress={() => props.onEdit(row.id)}
              />
            )}
            <AtomMenu
              label={row.actionsLabel}
              groups={[
                [
                  {
                    id: "up",
                    label: props.moveUpLabel,
                    isDisabled: index === 0,
                    onAction: () => props.onMove(row.id, index - 1),
                  },
                  {
                    id: "down",
                    label: props.moveDownLabel,
                    isDisabled: index === props.rows.length - 1,
                    onAction: () => props.onMove(row.id, index + 1),
                  },
                ],
                [
                  {
                    id: "remove",
                    label: props.removeLabel,
                    appearance: "danger",
                    onAction: () => props.onRemove(row.id),
                  },
                ],
              ]}
            />
          </>
        ),
      }))}
    />
  );
}
