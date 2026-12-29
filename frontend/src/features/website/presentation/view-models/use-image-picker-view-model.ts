import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import {
  imagePreviewUrl,
  type WebsiteFacade,
  type WebsiteImage,
} from "../../domain/public-api/website-facade";
import type {
  ImagePickerNotice,
  ImagePickerProps,
  ImagePickerState,
} from "../views/image-picker";
import { imagesRead } from "./pages-queries";

/**
 * The image picker of the page editor, shared by all its image fields.
 * open() shows it and hands the ID of the chosen image to its caller.
 */
export function useImagePickerViewModel(facade: WebsiteFacade): {
  readonly picker: ImagePickerProps;
  readonly open: (choose: (imageId: string) => void) => void;
} {
  const cache = useReadCache();
  const read = imagesRead(facade);
  const [request, setRequest] = useState<{
    readonly choose: (imageId: string) => void;
  } | null>(null);
  const loading = useRead(request === null ? null : read);
  const images = latestData(loading);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<ImagePickerNotice>("none");
  const [question, setQuestion] = useState<"none" | "delete">("none");
  const selected = images?.find((image) => image.id === selectedId);

  const store = (change: (all: readonly WebsiteImage[]) => WebsiteImage[]) => {
    cache.set(read, change(images ?? []));
    void cache.invalidate(read.key);
  };

  const upload = useChange({
    run: (file: File) => facade.uploadImage(file),
    onOutcome: (outcome) => {
      switch (outcome.kind) {
        case "uploaded":
          store((all) => [outcome.image, ...all]);
          setSelectedId(outcome.image.id);
          return;
        case "unreadable":
        case "tooLarge":
        case "unavailable":
          setNotice(outcome.kind);
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("uploadFailed");
          return;
        default:
          outcome satisfies never;
      }
    },
  });

  const remove = useChange({
    run: (id: string) => facade.deleteImage(id),
    onOutcome: (outcome, id) => {
      setQuestion("none");
      switch (outcome.kind) {
        case "deleted":
        case "unknownImage":
          store((all) => all.filter((image) => image.id !== id));
          return;
        case "inUse":
          void cache.invalidate(read.key);
          setNotice("inUse");
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("deleteFailed");
          return;
        default:
          outcome satisfies never;
      }
    },
  });

  const content = ((): Extract<
    ImagePickerState,
    { kind: "open" }
  >["images"] => {
    if (images !== undefined) {
      return {
        kind: "loaded",
        images: images.map(({ id, name }) => ({
          id,
          name,
          src: imagePreviewUrl(id),
        })),
      };
    }
    return { kind: loading.kind === "failed" ? "failed" : "loading" };
  })();

  return {
    open: (choose) => {
      // Pages may show other images since.
      void cache.invalidate(read.key);
      setSelectedId(null);
      setNotice("none");
      setRequest({ choose });
    },
    picker: {
      state:
        request === null
          ? { kind: "closed" }
          : {
              kind: "open",
              images: content,
              selection:
                selected === undefined
                  ? { kind: "none" }
                  : {
                      kind: selected.usedBy.length === 0 ? "unused" : "used",
                      id: selected.id,
                      name: selected.name,
                      usedBy: selected.usedBy,
                    },
              notice,
              uploadState: upload.isRunning ? "pending" : "enabled",
              question,
              deleteState: remove.isRunning ? "pending" : "enabled",
            },
      onSelect: (ids) => {
        setNotice("none");
        setSelectedId(ids.find((id) => id !== selected?.id) ?? null);
      },
      onUpload: (files) => {
        const [file] = files;
        if (file !== undefined && !upload.isRunning) {
          setNotice("none");
          upload.start(file);
        }
      },
      onChoose: () => {
        if (selected !== undefined) {
          request?.choose(selected.id);
          setRequest(null);
        }
      },
      onClose: () => setRequest(null),
      onAskDelete: () => {
        setNotice("none");
        setQuestion("delete");
      },
      onDeleteClose: () => setQuestion("none"),
      onDeleteConfirm: () => {
        if (selected !== undefined && !remove.isRunning) {
          remove.start(selected.id);
        }
      },
    },
  };
}
