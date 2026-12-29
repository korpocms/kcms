import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  BierfamilieFacade,
  BierfamilieProfileResult,
  LeibburschSaveResult,
} from "../../domain/public-api/bierfamilie-facade";
import type {
  BierfamilieSectionState,
  LeibburschProblem,
} from "../views/bierfamilie-section-view";
import {
  BIERFAMILIE_QUERY_KEY,
  choicesRead,
  profileRead,
} from "./bierfamilie-queries";

type Dialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly leibburschId: string;
      readonly since: string;
      readonly problem: LeibburschProblem;
    };

const CLOSED: Dialog = { kind: "closed" };

/**
 * The state and actions of the Bierfamilie section on a member's profile.
 * It shows its edit button if the API allows the caller to change the
 * Leibbursch, and loads the members to choose from once the panel opens.
 */
export function useBierfamilieSectionViewModel(
  facade: BierfamilieFacade,
  memberId: string,
) {
  const cache = useReadCache();
  const [dialog, setDialog] = useState<Dialog>(CLOSED);
  const [toast, setToast] = useState<BierfamilieSectionState["toast"]>({
    kind: "none",
  });
  const profile = useRead(profileRead(facade, memberId));
  const choices = useRead(dialog.kind === "open" ? choicesRead(facade) : null);

  const save = useChange({
    run: (open: { leibburschId: string; since: string }) =>
      open.leibburschId === ""
        ? facade.setLeibbursch(memberId, null, null)
        : facade.setLeibbursch(memberId, open.leibburschId, open.since),
    onOutcome: (outcome, open) => {
      if (outcome.kind !== "saved") {
        setDialog({ kind: "open", ...open, problem: problemOf(outcome) });
        return;
      }
      // The section of the old and the new Leibbursch changed too.
      void cache.invalidate(BIERFAMILIE_QUERY_KEY);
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

  const section = ((): BierfamilieSectionState["section"] => {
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

  const choicesState = ((): Extract<
    BierfamilieSectionState["dialog"],
    { kind: "open" }
  >["choices"] => {
    switch (choices.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return {
          kind: "loaded",
          members: choices.data.filter(
            (member) => member.memberId !== memberId,
          ),
        };
    }
  })();

  const state: BierfamilieSectionState = {
    section,
    dialog:
      dialog.kind === "closed"
        ? { kind: "closed" }
        : {
            kind: "open",
            leibburschId: dialog.leibburschId,
            since: dialog.since,
            choices: choicesState,
            problem: dialog.problem,
            submitState: save.isRunning ? "pending" : "enabled",
          },
    toast,
  };

  return {
    state,
    onEdit: () => {
      const data = latestData(profile);
      const current = data?.kind === "visible" ? data.profile.leibbursch : null;
      setDialog({
        kind: "open",
        leibburschId: current?.memberId ?? "",
        since: current?.since ?? "",
        problem: "none",
      });
    },
    onLeibburschChange: (leibburschId: string) => {
      if (dialog.kind === "open") {
        setDialog({ ...dialog, leibburschId, problem: "none" });
      }
    },
    onSinceChange: (since: string) => {
      if (dialog.kind === "open") {
        setDialog({ ...dialog, since, problem: "none" });
      }
    },
    onSubmit: () => {
      if (dialog.kind !== "open") {
        return;
      }
      if (dialog.leibburschId !== "" && dialog.since === "") {
        setDialog({ ...dialog, problem: "missing-since" });
        return;
      }
      save.start({ leibburschId: dialog.leibburschId, since: dialog.since });
    },
    onClose: () => setDialog(CLOSED),
  };
}

function loadedSection(
  result: BierfamilieProfileResult,
): BierfamilieSectionState["section"] {
  switch (result.kind) {
    case "hidden":
      return { kind: "hidden" };
    case "visible": {
      const { leibbursch, leibfuechse, canEditLeibbursch } = result.profile;
      return {
        kind: "loaded",
        leibbursch:
          leibbursch === null
            ? { kind: "none" }
            : { kind: "set", relative: leibbursch },
        leibfuechse,
        isEditable: canEditLeibbursch,
      };
    }
  }
}

function problemOf(
  outcome: Exclude<ReportedOutcome<LeibburschSaveResult>, { kind: "saved" }>,
): LeibburschProblem {
  switch (outcome.kind) {
    case "unknown-member":
    case "self-as-leibbursch":
    case "missing-since":
      return outcome.kind;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
