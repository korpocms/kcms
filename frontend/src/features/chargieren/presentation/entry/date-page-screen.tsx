import type { ReactNode } from "react";
import type { UseHostMark } from "./host-mark";
import { useDatePageViewModel } from "../view-models/use-date-page-view-model";
import { DatePageView } from "../views/date-page-view";
import { useChargierenFacade } from "./chargieren-facade-context";

/**
 * The page of the Chargiertermin with the slug, or missing when there is
 * none or the user may not see it; onBack leads to the Veranstaltungen,
 * also after it was deleted. useHostMark is a hook that adds what the
 * register knows about its host; it is called on every render.
 */
export function DatePageScreen(props: {
  slug: string;
  useHostMark: UseHostMark;
  missing: ReactNode;
  onBack: () => void;
}): ReactNode {
  const viewModel = useDatePageViewModel(
    useChargierenFacade(),
    props.slug,
    props.onBack,
    props.useHostMark,
  );
  return viewModel === "missing" ? (
    props.missing
  ) : (
    <DatePageView {...viewModel} onBack={props.onBack} />
  );
}
