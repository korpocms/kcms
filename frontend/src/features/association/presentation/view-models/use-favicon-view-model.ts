import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { AssociationFacade } from "../../domain/public-api/association-facade";
import type { FaviconForm, FaviconState } from "../views/favicon-view";
import { associationSettingsRead } from "./association-settings-query";

/**
 * The state and actions of the favicon: the current one, and replacing it
 * with a chosen image or removing it, which is saved at once. It shares
 * the settings with the form beside it, whose values being edited stay.
 */
export function useFaviconViewModel(facade: AssociationFacade) {
  const cache = useReadCache();
  const [notice, setNotice] = useState<FaviconForm["notice"]>("none");
  const [toast, setToast] = useState<FaviconState["toast"]>({ kind: "none" });
  const settings = useRead(associationSettingsRead(facade));

  const showChanged = async (kind: "saved" | "removed"): Promise<void> => {
    // Loading again also drops an answer that is still on its way from
    // before the change, such as after the file picker closed.
    await cache.invalidate(associationSettingsRead(facade).key);
    setToast((last) => ({
      kind,
      key: last.kind === "none" ? 1 : last.key + 1,
    }));
  };

  const upload = useChange({
    run: (file: Blob) => {
      setNotice("none");
      return facade.uploadFavicon(file);
    },
    onOutcome: async (outcome) => {
      switch (outcome.kind) {
        case "saved":
          await showChanged("saved");
          return;
        case "unreadable":
          setNotice("unreadable");
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("upload-failed");
          return;
        default:
          outcome satisfies never;
      }
    },
  });
  const removal = useChange({
    run: () => {
      setNotice("none");
      return facade.removeFavicon();
    },
    onOutcome: async (outcome) => {
      switch (outcome.kind) {
        case "success":
          await showChanged("removed");
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("remove-failed");
          return;
        default:
          outcome satisfies never;
      }
    },
  });
  const isChanging = upload.isRunning || removal.isRunning;

  const loaded = latestData(settings);
  const content: FaviconState["content"] =
    loaded === undefined || settings.kind === "failed"
      ? { kind: "unavailable" }
      : {
          kind: "loaded",
          form: {
            favicon:
              loaded.favicon === null
                ? { kind: "none" }
                : { kind: "set", url: facade.faviconUrl(loaded.favicon) },
            notice,
            change: upload.isRunning
              ? "uploading"
              : removal.isRunning
                ? "removing"
                : "none",
          },
        };

  return {
    state: { content, toast } satisfies FaviconState,
    onSelect: (file: Blob) => {
      if (!isChanging) {
        upload.start(file);
      }
    },
    onRemove: () => {
      if (!isChanging) {
        removal.start();
      }
    },
  };
}
