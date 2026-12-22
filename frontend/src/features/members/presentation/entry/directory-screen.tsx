import type { ReactElement } from "react";
import { useDirectoryViewModel } from "../view-models/use-directory-view-model";
import { DirectoryView } from "../views/directory-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The people of the association as a grid, each linking to their profile
 * at profileHref. chargen names the Chargen of the current semester by
 * the ID of the member who holds them.
 */
export function DirectoryScreen(props: {
  profileHref: (memberId: string) => string;
  chargen: ReadonlyMap<string, readonly string[]>;
}): ReactElement {
  const viewModel = useDirectoryViewModel(useMembersFacade(), props.chargen);
  return <DirectoryView {...viewModel} profileHref={props.profileHref} />;
}
