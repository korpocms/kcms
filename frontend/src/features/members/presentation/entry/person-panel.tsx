import { useQuery } from "@tanstack/react-query";
import type { ReactElement, ReactNode } from "react";
import { directoryQuery } from "../view-models/member-queries";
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
  const people = useQuery({
    ...directoryQuery(useMembersFacade()),
    enabled: props.memberId !== undefined,
  }).data?.people;
  const memberId = props.memberId;
  if (memberId === undefined) {
    return null;
  }
  const person = people?.find((candidate) => candidate.id === memberId);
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
