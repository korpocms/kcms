import type { ReactElement } from "react";
import type {
  OmnisearchKind,
  ResultTarget,
} from "../../domain/public-api/omnisearch-facade";
import type { OmniboxLinks } from "../view-models/omnibox-search";
import { useOmniboxViewModel } from "../view-models/use-omnibox-view-model";
import { OmniboxView } from "../views/omnibox-view";
import { useOmnisearchFacade } from "./omnisearch-facade-context";

export type { OmniboxLinks, OmnisearchKind, ResultTarget };

/**
 * The global search for the app shell (PRD 011): a search button with
 * its shortcut and the omnibox it opens. isOpen and query are the app's,
 * so it can open the search with a query, such as from a link;
 * onOpenChange and onQueryChange get the changes. links says where
 * results lead.
 */
export function Omnibox(props: {
  isOpen: boolean;
  query: string;
  onOpenChange: (isOpen: boolean) => void;
  onQueryChange: (query: string) => void;
  links: OmniboxLinks;
}): ReactElement {
  return <OmniboxView {...useOmniboxViewModel(useOmnisearchFacade(), props)} />;
}
