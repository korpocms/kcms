import type { ReactElement } from "react";
import {
  type GroupPermissionsTarget,
  useGroupPermissionsViewModel,
} from "../view-models/use-group-permissions-view-model";
import { GroupPermissionsView } from "../views/group-permissions-view";
import { useAccessFacade } from "./access-facade-context";

export type { GroupPermissionsTarget };

/**
 * The editor of the permissions a group grants, such as a status or a
 * position, as a side panel while target is set. Keep it rendered after
 * onClose: the toast of a save shows after the panel closed. Needs
 * access.groupPermissions.manage.
 */
export function GroupPermissionsEditor(props: {
  target: GroupPermissionsTarget | null;
  onClose: () => void;
}): ReactElement {
  const viewModel = useGroupPermissionsViewModel(
    useAccessFacade(),
    props.target,
    props.onClose,
  );
  return <GroupPermissionsView {...viewModel} />;
}
