import type { ReactElement } from "react";
import { useUsersViewModel } from "../view-models/use-users-view-model";
import { UsersView } from "../views/users-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The user administration. administers says whether the user may block
 * accounts and grant administration, issuesLinks whether they may issue
 * password links.
 */
export function UsersScreen(props: {
  administers: boolean;
  issuesLinks: boolean;
}): ReactElement {
  const viewModel = useUsersViewModel(useAccessFacade(), {
    issuesLinks: props.issuesLinks,
    administers: props.administers,
  });
  return <UsersView {...viewModel} administers={props.administers} />;
}
