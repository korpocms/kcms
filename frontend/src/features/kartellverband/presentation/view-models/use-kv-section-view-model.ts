import { useState } from "react";
import { defineRead, latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  KartellverbandFacade,
  KvProfileResult,
  KvSaveResult,
} from "../../domain/public-api/kartellverband-facade";
import type { KvSectionState } from "../views/kv-section-view";

type SaveProblem = "malformed" | "taken" | "failed";

type Dialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly value: string;
      readonly problem: "none" | SaveProblem;
    };

const CLOSED: Dialog = { kind: "closed" };

const profileRead = (facade: KartellverbandFacade, memberId: string) =>
  defineRead({
    key: ["kartellverband", "profile", memberId],
    run: (signal) => facade.profile(memberId, signal),
  });

/**
 * The state and actions of the KV section on a member's profile. It shows
 * its edit button if the API allows the caller to change the number.
 */
export function useKvSectionViewModel(
  facade: KartellverbandFacade,
  memberId: string,
) {
  const cache = useReadCache();
  const [dialog, setDialog] = useState<Dialog>(CLOSED);
  const [toast, setToast] = useState<KvSectionState["toast"]>({
    kind: "none",
  });
  const profile = useRead(profileRead(facade, memberId));

  const save = useChange({
    run: (value: string) => facade.saveProfile(memberId, value),
    onOutcome: (outcome, value) => {
      if (outcome.kind !== "saved") {
        setDialog({ kind: "open", value, problem: problemOf(outcome) });
        return;
      }
      cache.set(profileRead(facade, memberId), {
        kind: "visible",
        profile: outcome.profile,
      });
      setToast((last) => ({
        kind: "saved",
        key: last.kind === "saved" ? last.key + 1 : 1,
      }));
      setDialog(CLOSED);
    },
  });

  const section = ((): KvSectionState["section"] => {
    switch (profile.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return loadedSection(profile.data);
    }
  })();

  const state: KvSectionState = {
    section,
    dialog:
      dialog.kind === "closed"
        ? { kind: "closed" }
        : {
            kind: "open",
            value: dialog.value,
            problem: dialog.problem,
            submitState: save.isRunning ? "pending" : "enabled",
          },
    toast,
  };

  return {
    state,
    onEdit: () => {
      const data = latestData(profile);
      const current = data?.kind === "visible" ? data.profile.kvNumber : null;
      setDialog({ kind: "open", value: current ?? "", problem: "none" });
    },
    onChange: (value: string) =>
      setDialog({ kind: "open", value, problem: "none" }),
    onSubmit: () => {
      if (dialog.kind === "open") {
        save.start(dialog.value);
      }
    },
    onClose: () => setDialog(CLOSED),
  };
}

function loadedSection(result: KvProfileResult): KvSectionState["section"] {
  switch (result.kind) {
    case "hidden":
      return { kind: "hidden" };
    case "visible": {
      const { kvNumber, canEdit } = result.profile;
      return {
        kind: "loaded",
        number:
          kvNumber === null ? { kind: "none" } : { kind: "set", kvNumber },
        isEditable: canEdit,
      };
    }
  }
}

function problemOf(
  outcome: Exclude<ReportedOutcome<KvSaveResult>, { kind: "saved" }>,
): SaveProblem {
  switch (outcome.kind) {
    case "malformed":
    case "taken":
      return outcome.kind;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
