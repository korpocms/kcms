import type { ReactElement, ReactNode } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import { directoryRead } from "../view-models/member-queries";
import { PersonPanelView } from "../views/person-panel-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * A person's profile in a side panel, as the people page shows it;
 * nothing while memberId is undefined. profile renders the profile,
 * onExpand opens it as a page of its own.
 */
export function PersonPanel(props: {
  memberId: string | undefined;
  profile: (memberId: string) => ReactNode;
  onClose: () => void;
  onExpand: (memberId: string) => void;
}): ReactElement | null {
  const facade = useMembersFacade();
  const memberId = props.memberId;
  const directory = useRead(
    memberId === undefined ? null : directoryRead(facade),
  );
  if (memberId === undefined) {
    return null;
  }
  const person = latestData(directory)?.people.find(
    (candidate) => candidate.id === memberId,
  );
  return (
    <PersonPanelView
      open={{
        kind: "person",
        memberId,
        name:
          person === undefined
            ? { kind: "unlisted" }
            : {
                kind: "listed",
                name: `${person.firstName} ${person.lastName}`,
              },
        profile: props.profile(memberId),
      }}
      onClose={props.onClose}
      onExpand={props.onExpand}
    />
  );
}
