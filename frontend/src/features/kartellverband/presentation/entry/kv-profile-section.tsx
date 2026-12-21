import type { ReactElement } from "react";
import { useKvSectionViewModel } from "../view-models/use-kv-section-view-model";
import { KvSectionView } from "../views/kv-section-view";
import { useKartellverbandFacade } from "./kartellverband-facade-context";

/**
 * The KV section of a member's profile page (ADR 036). It loads and
 * checks on its own; pageMode "editing" shows its edit button if the
 * caller may change the number.
 */
export function KvProfileSection(props: {
  memberId: string;
  pageMode: "viewing" | "editing";
}): ReactElement {
  const viewModel = useKvSectionViewModel(
    useKartellverbandFacade(),
    props.memberId,
    props.pageMode === "editing",
  );
  return <KvSectionView {...viewModel} />;
}
