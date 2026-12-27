import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  GLOBAL_SCOPE,
  keywordsFor,
  parseQuery,
} from "../../../../core/search-query/public-api/search-query";
import { useSearchQuery } from "../../../../core/search-query/public-api/search-query-context";
import { globalTags } from "../../../../core/search-query/public-api/view-query";
import type {
  OmnisearchFacade,
  OmnisearchRequest,
} from "../../domain/public-api/omnisearch-facade";
import type { OmniboxViewState } from "../views/omnibox-state";
import {
  type OmniboxLinks,
  omniboxContentOf,
  omnisearchRequestOf,
  type RequestProgress,
  withInserted,
} from "./omnibox-search";
import { omnisearchQuery } from "./omnisearch-queries";

/**
 * How long the global search waits after a keystroke before it asks the
 * server (PRD 011, ADR 043).
 */
export const OMNIBOX_DELAY_MS = 250;

/** A request that is never sent, for the disabled query. */
const NOTHING: OmnisearchRequest = { kinds: [] };

/**
 * What the global search takes from the app: whether it is open and the
 * query, with the actions that change them, and where results lead.
 */
export type OmniboxAddress = {
  readonly isOpen: boolean;
  readonly query: string;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly onQueryChange: (query: string) => void;
  readonly links: OmniboxLinks;
};

/**
 * The state and actions of the global search (PRD 011). The query is
 * read in the instance's time zone as typed, for its marks; once typing
 * has paused for OMNIBOX_DELAY_MS, the server searches every kind the
 * query searches, while the omnibox keeps the previous results. A query
 * with problems is not sent; the omnibox explains its first problem.
 */
export function useOmniboxViewModel(
  facade: OmnisearchFacade,
  address: OmniboxAddress,
) {
  const settings = useSearchQuery();
  const context = { scope: GLOBAL_SCOPE, ...settings };
  const settledText = useSettled(address.query, OMNIBOX_DELAY_MS);
  const typed = parseQuery(address.query, context);
  const settled = parseQuery(settledText, context);
  const request = omnisearchRequestOf(settled);
  const search = useQuery({
    ...omnisearchQuery(facade, settled.text, request ?? NOTHING),
    enabled: address.isOpen && request !== null,
  });
  const progress: RequestProgress = search.isError
    ? { kind: "failed" }
    : search.data === undefined
      ? { kind: "waiting" }
      : {
          kind: "answered",
          text: search.data.text,
          answer: search.data.answer,
          isStale: search.isPlaceholderData,
        };
  // The filters show as tags, the field holds the rest (PRD 011).
  const { split, tags } = globalTags(typed);
  const state: OmniboxViewState = {
    isOpen: address.isOpen,
    query: split.text,
    marks: split.marks,
    tags: tags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      value: tag.value,
      isNegated: tag.isNegated,
      text: {
        value: tag.text,
        onChange: (text) => address.onQueryChange(tag.write(text)),
      },
      onRemove: () => address.onQueryChange(tag.remove()),
    })),
    content: omniboxContentOf(
      typed,
      settled,
      progress,
      keywordsFor(GLOBAL_SCOPE),
      address.links,
    ),
  };
  return {
    state,
    onOpen: () => address.onOpenChange(true),
    onOpenChange: address.onOpenChange,
    onQueryChange: (shown: string) => address.onQueryChange(split.join(shown)),
    onInsert: (piece: string) =>
      address.onQueryChange(withInserted(address.query, piece)),
  };
}

/**
 * The value once it has stayed the same for delay milliseconds. An empty
 * value settles at once, so clearing the field shows the help at once.
 */
function useSettled(value: string, delay: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (value === settled) {
      return;
    }
    const timer = setTimeout(() => setSettled(value), value === "" ? 0 : delay);
    return () => clearTimeout(timer);
  }, [value, settled, delay]);
  return settled;
}
