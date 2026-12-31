import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import type {
  PackagesFacade,
  UpdateMode,
  UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import type { ModeEditor, UpdatesToast } from "../views/updates-view";
import { modeEffectOf } from "./mode-effect";
import { updatesRead } from "./updates-query";

const MODES: readonly UpdateMode[] = ["automatic", "manual"];

/** The editor while it is open; chosen is null until a mode is known. */
type Draft = {
  readonly chosen: UpdateMode | null;
  readonly error: "none" | "failed";
};

/**
 * The editor of the update mode and the toast of its last save. overview
 * is undefined while the state of the updates is unknown; the mode can be
 * chosen all the same, which repairs a stored one that cannot be read.
 * Saving loads the state again, also for the menu and the start page.
 */
export function useModeEditor(
  facade: PackagesFacade,
  overview: UpdatesOverview | undefined,
) {
  const cache = useReadCache();
  const read = updatesRead(facade);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toast, setToast] = useState<UpdatesToast>({ kind: "none" });

  const save = useChange({
    run: (mode: UpdateMode) => facade.saveMode(mode),
    onOutcome: async (outcome, mode) => {
      switch (outcome.kind) {
        case "saved":
          if (overview !== undefined) {
            cache.set(read, { ...overview, mode });
          }
          await cache.invalidate(read.key);
          setDraft(null);
          setToast((last) => ({
            kind: "saved",
            key: last.kind === "saved" ? last.key + 1 : 1,
          }));
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setDraft((open) =>
            open === null ? null : { ...open, error: "failed" },
          );
      }
    },
  });

  return {
    modeEditor: editorOf(draft, overview, save.isRunning),
    toast,
    onModeOpen: () =>
      setDraft({ chosen: overview?.mode ?? null, error: "none" }),
    onModeClose: () => {
      if (!save.isRunning) {
        setDraft(null);
      }
    },
    onModeChange: (value: string) => {
      const chosen = MODES.find((known) => known === value);
      if (chosen !== undefined && !save.isRunning) {
        setDraft({ chosen, error: "none" });
      }
    },
    onModeSave: () => {
      if (draft !== null && draft.chosen !== null && !save.isRunning) {
        save.start(draft.chosen);
      }
    },
  };
}

function editorOf(
  draft: Draft | null,
  overview: UpdatesOverview | undefined,
  isSaving: boolean,
): ModeEditor {
  if (draft === null) {
    return { kind: "closed" };
  }
  const { chosen, error } = draft;
  if (chosen === null) {
    return {
      kind: "open",
      chosen: "none",
      effect: { kind: "none" },
      error,
      save: "disabled",
    };
  }
  return {
    kind: "open",
    chosen,
    effect:
      overview === undefined
        ? { kind: "none" }
        : modeEffectOf(overview, chosen),
    error,
    save: isSaving ? "pending" : "enabled",
  };
}
