import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  BierfamilieFacade,
  LeibburschSaveResult,
} from "../../domain/public-api/bierfamilie-facade";
import type {
  BierfamilieSectionState,
  LeibburschProblem,
} from "../views/bierfamilie-section-view";
import {
  BIERFAMILIE_QUERY_KEY,
  choicesQuery,
  profileQuery,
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
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(CLOSED);
  const [toast, setToast] = useState<BierfamilieSectionState["toast"]>({
    kind: "none",
  });
  const profile = useQuery(profileQuery(facade, memberId));
  const choices = useQuery({
    ...choicesQuery(facade),
    enabled: dialog.kind === "open",
  });

  const save = useMutation({
    mutationFn: (open: {
      leibburschId: string;
      since: string;
    }): Promise<LeibburschSaveResult> =>
      open.leibburschId === ""
        ? facade.setLeibbursch(memberId, null, null)
        : facade.setLeibbursch(memberId, open.leibburschId, open.since),
    onSuccess: (result, open) => {
      switch (result.kind) {
        case "unknown-member":
        case "self-as-leibbursch":
        case "leibfux-as-leibbursch":
        case "missing-since":
          setDialog({ kind: "open", ...open, problem: result.kind });
          return;
        case "saved":
          // The section of the old and the new Leibbursch changed too.
          void queryClient.invalidateQueries({
            queryKey: BIERFAMILIE_QUERY_KEY,
          });
          queryClient.setQueryData(profileQuery(facade, memberId).queryKey, {
            kind: "visible",
            profile: result.profile,
          });
          setToast((last) => ({
            kind: "saved",
            key: last.kind === "saved" ? last.key + 1 : 1,
          }));
          setDialog(CLOSED);
      }
    },
    onError: (_error, open) =>
      setDialog({ kind: "open", ...open, problem: "failed" }),
  });

  const section = ((): BierfamilieSectionState["section"] => {
    if (profile.isPending) {
      return { kind: "loading" };
    }
    if (profile.isError) {
      return { kind: "failed" };
    }
    switch (profile.data.kind) {
      case "hidden":
        return { kind: "hidden" };
      case "visible": {
        const data = profile.data.profile;
        return {
          kind: "loaded",
          leibbursch:
            data.leibbursch === null
              ? { kind: "none" }
              : { kind: "set", relative: data.leibbursch },
          leibfuechse: data.leibfuechse,
          isEditable: data.canEditLeibbursch,
        };
      }
    }
  })();

  const choicesState = ((): Extract<
    BierfamilieSectionState["dialog"],
    { kind: "open" }
  >["choices"] => {
    if (choices.isPending) {
      return { kind: "loading" };
    }
    if (choices.isError) {
      return { kind: "failed" };
    }
    return {
      kind: "loaded",
      members: choices.data.filter((member) => member.memberId !== memberId),
    };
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
            submitState: save.isPending ? "pending" : "enabled",
          },
    toast,
  };

  return {
    state,
    onEdit: () => {
      const current =
        profile.data?.kind === "visible"
          ? profile.data.profile.leibbursch
          : null;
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
      save.mutate({ leibburschId: dialog.leibburschId, since: dialog.since });
    },
    onClose: () => setDialog(CLOSED),
  };
}
