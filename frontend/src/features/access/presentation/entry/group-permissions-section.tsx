import type { ReactElement } from "react";
import {
  type GroupPermissionsTarget,
  useGroupPermissionsViewModel,
} from "../view-models/use-group-permissions-view-model";
import { GroupPermissionsView } from "../views/group-permissions-view";
import { useAccessFacade } from "./access-facade-context";

export type { GroupPermissionsTarget };

/**
 * The permissions a group grants, such as a status or a position, as a
 * section of the host's screen, with a side panel that edits them.
 * description says who gets them in addition to their other permissions.
 * Needs access.groupPermissions.manage.
 */
export function GroupPermissionsSection(
  props: GroupPermissionsTarget,
): ReactElement {
  const viewModel = useGroupPermissionsViewModel(useAccessFacade(), props);
  return <GroupPermissionsView {...viewModel} />;
}
