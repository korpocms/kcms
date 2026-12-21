import type { ReactElement, ReactNode } from "react";
import { useUsersViewModel } from "../view-models/use-users-view-model";
import { UsersView } from "../views/users-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The user administration. navigation is the management navigation the
 * app shows above it; administers says whether the user may block
 * accounts and grant administration.
 */
export function UsersScreen(props: {
  navigation: ReactNode;
  administers: boolean;
}): ReactElement {
  const viewModel = useUsersViewModel(useAccessFacade());
  return (
    <UsersView
      {...viewModel}
      navigation={props.navigation}
      administers={props.administers}
    />
  );
}
