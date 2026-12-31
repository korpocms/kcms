import type { ReactNode } from "react";
import type { UseHostMark } from "./host-mark";
import { useDatePageViewModel } from "../view-models/use-date-page-view-model";
import { DatePageView } from "../views/date-page-view";
import { useChargierenFacade } from "./chargieren-facade-context";

/**
 * The page of the Chargiertermin with the slug, or missing when there is
 * none or the user may not see it; onBack leads to the Veranstaltungen,
 * also after it was deleted. useHostMark is a hook that adds what the
 * register knows about its host; it is called on every render. memberHref
 * is the address of a participant's page, null for a user who may not see
 * it.
 */
export function DatePageScreen(props: {
  slug: string;
  useHostMark: UseHostMark;
  missing: ReactNode;
  onBack: () => void;
  memberHref: ((memberId: string) => string) | null;
}): ReactNode {
  const viewModel = useDatePageViewModel(
    useChargierenFacade(),
    props.slug,
    props.onBack,
    props.useHostMark,
    props.memberHref,
  );
  return viewModel === "missing" ? (
    props.missing
  ) : (
    <DatePageView {...viewModel} onBack={props.onBack} />
  );
}
