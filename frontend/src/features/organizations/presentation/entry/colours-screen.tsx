import type { ReactElement } from "react";
import { usePaletteViewModel } from "../view-models/use-palette-view-model";
import { PaletteView } from "../views/palette-view";
import { useOrganizationsFacade } from "./organizations-facade-context";

/**
 * Verwaltung › Korporationen › Farbpalette: the colours the
 * organizations' colours come from, to add, change, and delete
 * (PRD 015). onBack returns to the organizations.
 */
export function ColoursScreen(props: { onBack: () => void }): ReactElement {
  const viewModel = usePaletteViewModel(useOrganizationsFacade(), props);
  return <PaletteView {...viewModel} />;
}
