import type { ReactElement, ReactNode } from "react";
import { useStatusesViewModel } from "../view-models/use-statuses-view-model";
import { StatusesView } from "../views/statuses-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The group a status stands for, as a section of its permissions gets it:
 * its reference members.status:<id>, its name, and who gets the permissions in
 * addition to their others.
 */
export type StatusGroup = {
  readonly group: string;
  readonly name: string;
  readonly description: string;
};

/**
 * The administration of membership statuses. navigation is the management navigation
 * the app shows above it. With permissionsSection, the chosen status shows
 * the permissions it grants below its data. With copyPermissions, a
 * duplicate gets the permissions of the group it copies; both are group
 * references.
 */
export function StatusesScreen(props: {
  navigation: ReactNode;
  permissionsSection?: (group: StatusGroup) => ReactNode;
  copyPermissions?: (fromGroup: string, toGroup: string) => Promise<void>;
}): ReactElement {
  const copy = props.copyPermissions;
  const viewModel = useStatusesViewModel(
    useMembersFacade(),
    copy === undefined
      ? undefined
      : (fromId, toId) => copy(statusGroup(fromId), statusGroup(toId)),
  );
  const { detail, selectedId } = viewModel.state;
  const section = props.permissionsSection;
  return (
    <StatusesView
      {...viewModel}
      navigation={props.navigation}
      permissionsSection={(description) =>
        section !== undefined &&
        detail.kind === "existing" &&
        selectedId !== undefined
          ? section({
              group: statusGroup(selectedId),
              name: detail.displayName,
              description,
            })
          : null
      }
    />
  );
}

function statusGroup(id: string): string {
  return `members.status:${id}`;
}
