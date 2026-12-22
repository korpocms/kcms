import type { ReactElement } from "react";
import { useSemesterStatusViewModel } from "../view-models/use-semester-status-view-model";
import { SemesterStatusView } from "../views/semester-status-view";
import { useMembersFacade } from "./members-facade-context";
import { useMemberPhotos } from "./use-member-photos";

/**
 * The Members section of a semester's page: who got which status from
 * from to before to, each YYYY-MM-DD, grouped by status in the
 * configured order. Each member links to their profile at profileHref.
 */
export function SemesterStatusSection(props: {
  from: string;
  to: string;
  profileHref: (memberId: string) => string;
}): ReactElement {
  const state = useSemesterStatusViewModel(
    useMembersFacade(),
    props.from,
    props.to,
  );
  const photos = useMemberPhotos(
    state.kind === "loaded"
      ? [
          ...new Set(
            state.groups.flatMap((group) =>
              group.people.map((person) => person.memberId),
            ),
          ),
        ]
      : [],
  );
  return (
    <SemesterStatusView
      state={state}
      profileHref={props.profileHref}
      pictureOf={(memberId) => photos.get(memberId)}
    />
  );
}
