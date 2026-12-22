import type { ReactElement, ReactNode } from "react";
import { usePositionsViewModel } from "../view-models/use-positions-view-model";
import { PositionsView } from "../views/positions-view";
import { useSemestersFacade } from "./semesters-facade-context";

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
 * The administration of positions. navigation is the management
 * navigation the app shows above it. With permissionsSection, the chosen
 * position shows the permissions it grants below its data. With
 * copyPermissions, a duplicate gets the permissions of the group it
 * copies; both are group references.
 */
export function PositionsScreen(props: {
  navigation: ReactNode;
  permissionsSection?: (group: PositionGroup) => ReactNode;
  copyPermissions?: (fromGroup: string, toGroup: string) => Promise<void>;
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
      navigation={props.navigation}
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
