import type { ReactElement, ReactNode } from "react";
import { useDirectoryViewModel } from "../view-models/use-directory-view-model";
import type { DirectoryState } from "../views/directory-view";
import type { DirectoryOpenPerson } from "../views/person-panel-view";
import type { QueryChange } from "../view-models/use-members-view-model";
import { DirectoryView } from "../views/directory-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The people of the association as a grid, each card linking to
 * personHref, the address that opens the person's profile beside the
 * grid. openId is the person whose profile is open, which profile
 * renders; onClose closes it, and onExpand opens it as a page of its own.
 * chargen names the Chargen of the current semester by the ID of the
 * member who holds them. query is the search query in the address
 * (PRD 011); onQueryChange gets a changed one, typed or written by the
 * filter. globalSearchHref is the address of a query in the global
 * search.
 */
export function DirectoryScreen(props: {
  personHref: (memberId: string) => string;
  openId: string | undefined;
  profile: (memberId: string) => ReactNode;
  onClose: () => void;
  onExpand: (memberId: string) => void;
  chargen: ReadonlyMap<string, readonly string[]>;
  query: string;
  onQueryChange: (query: string, change: QueryChange) => void;
  globalSearchHref: (query: string) => string;
}): ReactElement {
  const viewModel = useDirectoryViewModel(
    useMembersFacade(),
    props.chargen,
    props,
  );
  return (
    <DirectoryView
      {...viewModel}
      personHref={props.personHref}
      open={openPerson(viewModel.state.list, props.openId, props.profile)}
      onClose={props.onClose}
      onExpand={props.onExpand}
    />
  );
}

function openPerson(
  list: DirectoryState["list"],
  memberId: string | undefined,
  profile: (memberId: string) => ReactNode,
): DirectoryOpenPerson {
  if (memberId === undefined) {
    return { kind: "none" };
  }
  const listed =
    list.kind === "loaded"
      ? list.groups
          .flatMap((group) => group.people)
          .find((person) => person.id === memberId)
      : undefined;
  return {
    kind: "person",
    memberId,
    name:
      listed === undefined
        ? { kind: "unlisted" }
        : { kind: "listed", name: listed.name },
    profile: profile(memberId),
  };
}
