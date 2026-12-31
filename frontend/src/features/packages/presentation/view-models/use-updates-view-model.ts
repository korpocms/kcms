import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  PackagesFacade,
  Update,
  UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import type { UpdatesNotice, UpdatesState } from "../views/updates-view";
import { type Installation, updatesPageOf } from "./updates-page";
import { updatesRead } from "./updates-query";
import { useModeEditor } from "./use-mode-editor";
import { useInstallProgress } from "./use-install-progress";

const reloadDocument = () => window.location.reload();

/**
 * The state and the actions of the Updates page. advance runs the
 * background work that is due, which holds the steps of an update.
 */
export function useUpdatesViewModel(
  facade: PackagesFacade,
  advance: () => Promise<unknown>,
) {
  const cache = useReadCache();
  const read = updatesRead(facade);
  const updates = useRead(read);
  const overview = latestData(updates);
  const { installation, follow } = useInstallProgress({
    facade,
    overview,
    advance,
    reload: reloadDocument,
  });
  const { modeEditor, ...mode } = useModeEditor(
    facade,
    updates.kind === "loaded" ? updates.data : undefined,
  );
  const [notice, setNotice] = useState<UpdatesNotice>("none");
  const [isConfirming, setConfirming] = useState(false);

  const check = useChange({
    run: () => facade.check(),
    onOutcome: (outcome) => {
      switch (outcome.kind) {
        case "checked":
          cache.set(read, outcome.overview);
          return;
        case "busy":
          setNotice("busy");
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("checkFailed");
      }
    },
  });
  const install = useChange({
    run: (update: Update) => facade.install(update.id),
    onOutcome: async (outcome, update) => {
      switch (outcome.kind) {
        case "requested":
          follow(update);
          break;
        case "timeout":
        case "unreachable":
          // It may have started all the same; following it finds out.
          setNotice("noAnswer");
          follow(update);
          break;
        case "superseded":
        case "alreadyRunning":
        case "unsuitable":
          await cache.invalidate(read.key);
          setNotice(outcome.kind);
          break;
        case "serverError":
        case "invalidResponse":
          await cache.invalidate(read.key);
          setNotice("installFailed");
      }
      setConfirming(false);
    },
  });

  const update = overview?.update ?? null;
  return {
    state: stateOf(updates, installation, {
      notice,
      check: check.isRunning ? "pending" : "enabled",
      confirmation: !isConfirming
        ? "closed"
        : install.isRunning
          ? "pending"
          : "open",
    }),
    ...mode,
    // The mode waits until an update that is under way is done.
    modeEditor:
      installation === null ? modeEditor : ({ kind: "closed" } as const),
    onRetry: () => {
      void cache.invalidate(read.key);
    },
    onCheck: () => {
      if (!check.isRunning) {
        setNotice("none");
        check.start();
      }
    },
    onInstall: () => {
      setNotice("none");
      setConfirming(true);
    },
    onInstallCancel: () => {
      if (!install.isRunning) {
        setConfirming(false);
      }
    },
    onInstallConfirm: () => {
      if (update !== null && !install.isRunning) {
        install.start(update);
      }
    },
  };
}

function stateOf(
  updates: ReadState<UpdatesOverview>,
  installation: Installation | null,
  actions: Omit<
    Extract<UpdatesState, { readonly kind: "loaded" }>,
    "kind" | "page"
  >,
): UpdatesState {
  switch (updates.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      // While an update runs, a request may fail without meaning.
      return updates.previous !== undefined && installation !== null
        ? {
            kind: "loaded",
            page: updatesPageOf(updates.previous, installation),
            ...actions,
          }
        : {
            kind: "failed",
            retry: updates.isRefreshing ? "pending" : "enabled",
          };
    case "loaded":
      return {
        kind: "loaded",
        page: updatesPageOf(updates.data, installation),
        ...actions,
      };
  }
}
