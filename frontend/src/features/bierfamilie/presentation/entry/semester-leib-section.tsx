import type { ReactElement } from "react";
import { useSemesterLeibViewModel } from "../view-models/use-semester-leib-view-model";
import { SemesterLeibView } from "../views/semester-leib-view";
import { useBierfamilieFacade } from "./bierfamilie-facade-context";

/**
 * The Bierfamilie section of a semester's page: the Leib relations that
 * began from from to before to, each YYYY-MM-DD, each Leibfux linking
 * to their profile at profileHref. Empty if the caller may not see
 * Bierfamilien.
 */
export function SemesterLeibSection(props: {
  from: string;
  to: string;
  profileHref: (memberId: string) => string;
}): ReactElement {
  return (
    <SemesterLeibView
      state={useSemesterLeibViewModel(
        useBierfamilieFacade(),
        props.from,
        props.to,
      )}
      profileHref={props.profileHref}
    />
  );
}
