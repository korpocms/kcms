import type { ReactElement } from "react";
import { useUsersViewModel } from "../view-models/use-users-view-model";
import { UsersView } from "../views/users-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The user administration. administers says whether the user may block
 * accounts and grant administration.
 */
export function UsersScreen(props: { administers: boolean }): ReactElement {
  const viewModel = useUsersViewModel(useAccessFacade());
  return <UsersView {...viewModel} administers={props.administers} />;
}
