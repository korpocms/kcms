import { useReadCache } from "../../../../core/query/public-api/read-cache";
import type { ReadState } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  PackagesFacade,
  UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import type { UpdatesState } from "../views/updates-view";
import { updatesPageOf } from "./updates-page";
import { updatesRead } from "./updates-query";

/**
 * The state of the Updates page.
 */
export function useUpdatesViewModel(facade: PackagesFacade): {
  readonly state: UpdatesState;
  readonly onRetry: () => void;
} {
  const cache = useReadCache();
  const read = updatesRead(facade);
  return {
    state: stateOf(useRead(read)),
    onRetry: () => {
      void cache.invalidate(read.key);
    },
  };
}

function stateOf(updates: ReadState<UpdatesOverview>): UpdatesState {
  switch (updates.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return {
        kind: "failed",
        retry: updates.isRefreshing ? "pending" : "enabled",
      };
    case "loaded":
      return { kind: "loaded", page: updatesPageOf(updates.data) };
  }
}
