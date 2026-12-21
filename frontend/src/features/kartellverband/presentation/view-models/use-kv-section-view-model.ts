import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  KartellverbandFacade,
  KvSaveResult,
} from "../../domain/public-api/kartellverband-facade";
import type { KvSectionState } from "../views/kv-section-view";

type Dialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly value: string;
      readonly problem: "none" | "malformed" | "taken" | "failed";
    };

const CLOSED: Dialog = { kind: "closed" };

const queryKey = (memberId: string) =>
  ["kartellverband", "profile", memberId] as const;

/**
 * The state and actions of the KV section on a member's profile. It shows
 * its edit button only while the page is in editing and the API allows
 * the caller to change the number.
 */
export function useKvSectionViewModel(
  facade: KartellverbandFacade,
  memberId: string,
  isPageEditing: boolean,
) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(CLOSED);
  const [toast, setToast] = useState<KvSectionState["toast"]>({
    kind: "none",
  });
  const profile = useQuery({
    queryKey: queryKey(memberId),
    queryFn: () => facade.profile(memberId),
  });

  const save = useMutation({
    mutationFn: (value: string): Promise<KvSaveResult> =>
      facade.saveProfile(memberId, value),
    onSuccess: (result, value) => {
      switch (result.kind) {
        case "malformed":
        case "taken":
          setDialog({ kind: "open", value, problem: result.kind });
          return;
        case "saved":
          queryClient.setQueryData(queryKey(memberId), {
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
    onError: (_error, value) =>
      setDialog({ kind: "open", value, problem: "failed" }),
  });

  const section = ((): KvSectionState["section"] => {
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
          number:
            data.kvNumber === null || data.link === null
              ? { kind: "none" }
              : { kind: "set", kvNumber: data.kvNumber, link: data.link },
          isEditable: isPageEditing && data.canEdit,
        };
      }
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
            submitState: save.isPending ? "pending" : "enabled",
          },
    toast,
  };

  return {
    state,
    onEdit: () => {
      const current =
        profile.data?.kind === "visible" ? profile.data.profile.kvNumber : null;
      setDialog({ kind: "open", value: current ?? "", problem: "none" });
    },
    onChange: (value: string) =>
      setDialog({ kind: "open", value, problem: "none" }),
    onSubmit: () => {
      if (dialog.kind === "open") {
        save.mutate(dialog.value);
      }
    },
    onClose: () => setDialog(CLOSED),
  };
}
