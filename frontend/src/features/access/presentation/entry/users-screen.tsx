import type { ReactElement, ReactNode } from "react";
import { useUsersViewModel } from "../view-models/use-users-view-model";
import { UsersView } from "../views/users-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The user administration. navigation is the management navigation the
 * app shows above it.
 */
export function UsersScreen(props: { navigation: ReactNode }): ReactElement {
  const viewModel = useUsersViewModel(useAccessFacade());
  return <UsersView {...viewModel} navigation={props.navigation} />;
}
