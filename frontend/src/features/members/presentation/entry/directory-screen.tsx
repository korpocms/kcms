import type { ReactElement } from "react";
import { useDirectoryViewModel } from "../view-models/use-directory-view-model";
import { DirectoryView } from "../views/directory-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The people of the association as a grid, each linking to their profile
 * at profileHref.
 */
export function DirectoryScreen(props: {
  profileHref: (memberId: string) => string;
}): ReactElement {
  const viewModel = useDirectoryViewModel(useMembersFacade());
  return <DirectoryView {...viewModel} profileHref={props.profileHref} />;
}
