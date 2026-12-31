import type { ReactElement } from "react";
import { useVisitsViewModel } from "../view-models/use-visits-view-model";
import { VisitsView } from "../views/visits-view";
import { useChargierenFacade } from "./chargieren-facade-context";

/**
 * "Unsere Besuche" for the page of an organization: the Chargiertermine
 * it hosted and will host. Render it only for users who may see
 * Chargiertermine. dateHref is the address of the page of one.
 */
export function VisitsSection(props: {
  hostId: string;
  dateHref: (slug: string) => string;
}): ReactElement {
  const viewModel = useVisitsViewModel(
    useChargierenFacade(),
    props.hostId,
    props.dateHref,
  );
  return <VisitsView {...viewModel} />;
}
