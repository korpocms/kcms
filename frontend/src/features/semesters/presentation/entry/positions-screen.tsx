import type { ReactElement, ReactNode } from "react";
import {
  type CopyPermissions,
  usePositionsViewModel,
} from "../view-models/use-positions-view-model";
import { PositionsView } from "../views/positions-view";
import { useSemestersFacade } from "./semesters-facade-context";

export type { CopyPermissions };

/**
 * The group a position stands for, as a section of its permissions gets
 * it: its reference semesters.position:<id>, its name, who gets the
 * permissions in addition to their others, and whether they are locked
 * because the position is archived.
 */
export type PositionGroup = {
  readonly group: string;
  readonly name: string;
  readonly description: string;
  readonly isLocked: boolean;
};

/**
 * The administration of positions. With permissionsSection, the chosen
 * position shows the permissions it grants below its data. With
 * copyPermissions, a duplicate gets the permissions of the group it
 * copies; both are group references. If that fails, the page says so.
 */
export function PositionsScreen(props: {
  permissionsSection?: (group: PositionGroup) => ReactNode;
  copyPermissions?: CopyPermissions;
}): ReactElement {
  const copy = props.copyPermissions;
  const viewModel = usePositionsViewModel(
    useSemestersFacade(),
    copy === undefined
      ? undefined
      : (fromId, toId) => copy(positionGroup(fromId), positionGroup(toId)),
  );
  const { detail, selectedId } = viewModel.state;
  const section = props.permissionsSection;
  return (
    <PositionsView
      {...viewModel}
      permissionsSection={(description) =>
        section !== undefined &&
        detail.kind === "existing" &&
        selectedId !== undefined
          ? section({
              group: positionGroup(selectedId),
              name: detail.displayName,
              description,
              isLocked: detail.isArchived,
            })
          : null
      }
    />
  );
}

function positionGroup(id: string): string {
  return `semesters.position:${id}`;
}
