import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AssociationFacade,
  AssociationSettings,
} from "../../domain/public-api/association-facade";
import type { FaviconForm, FaviconState } from "../views/favicon-view";
import {
  associationSettingsKey,
  associationSettingsQuery,
} from "./association-settings-query";

/**
 * The state and actions of the favicon: the current one, and replacing it
 * with a chosen image or removing it, which is saved at once. It shares the settings
 * with the form beside it and changes only their favicon, so values being
 * edited there stay.
 */
export function useFaviconViewModel(facade: AssociationFacade) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<FaviconForm["notice"]>("none");
  const [toast, setToast] = useState<FaviconState["toast"]>({ kind: "none" });
  const settings = useQuery(associationSettingsQuery(facade));

  const showChanged = async (
    changed: AssociationSettings,
    kind: "saved" | "removed",
  ): Promise<void> => {
    // The settings may be loading again, such as after the file picker
    // closed; an answer from before the change would undo it here.
    await queryClient.cancelQueries({ queryKey: associationSettingsKey });
    queryClient.setQueryData(
      associationSettingsQuery(facade).queryKey,
      (current) =>
        current === undefined
          ? changed
          : { ...current, favicon: changed.favicon },
    );
    setToast((last) => ({
      kind,
      key: last.kind === "none" ? 1 : last.key + 1,
    }));
  };

  const upload = useMutation({
    mutationFn: (file: Blob) => facade.uploadFavicon(file),
    onMutate: () => setNotice("none"),
    onSuccess: async (outcome) => {
      switch (outcome.kind) {
        case "saved":
          await showChanged(outcome.settings, "saved");
          return;
        case "unreadable":
          setNotice("unreadable");
      }
    },
    onError: () => setNotice("upload-failed"),
  });
  const removal = useMutation({
    mutationFn: () => facade.removeFavicon(),
    onMutate: () => setNotice("none"),
    onSuccess: (settings) => showChanged(settings, "removed"),
    onError: () => setNotice("remove-failed"),
  });
  const isChanging = upload.isPending || removal.isPending;

  const loaded = settings.data;
  const content: FaviconState["content"] =
    loaded === undefined || settings.isError
      ? { kind: "unavailable" }
      : {
          kind: "loaded",
          form: {
            favicon:
              loaded.favicon === null
                ? { kind: "none" }
                : { kind: "set", url: facade.faviconUrl(loaded.favicon) },
            notice,
            change: upload.isPending
              ? "uploading"
              : removal.isPending
                ? "removing"
                : "none",
          },
        };

  return {
    state: { content, toast } satisfies FaviconState,
    onSelect: (file: Blob) => {
      if (!isChanging) {
        upload.mutate(file);
      }
    },
    onRemove: () => {
      if (!isChanging) {
        removal.mutate();
      }
    },
  };
}
