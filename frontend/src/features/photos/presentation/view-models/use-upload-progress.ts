import { useState } from "react";
import type { UploadProgressState } from "../views/upload-progress-view";
import { clearFinishedUploads, usePhotoUploads } from "./photo-uploads";

/**
 * The progress of the photo uploads for every page: how they stand, the
 * panel with each photo, and closing the progress once they are done,
 * which forgets the finished ones. albumHref is the address of an album.
 */
export function useUploadProgress(albumHref: (eventId: string) => string) {
  const uploads = usePhotoUploads();
  const [isOpen, setOpen] = useState(false);
  const count = (kind: string) =>
    uploads.filter((upload) => upload.status.kind === kind).length;
  const done = count("done");
  const failed = count("failed");
  const total = uploads.length;
  const sent = uploads.reduce(
    (sum, upload) =>
      sum +
      (upload.status.kind === "sending"
        ? upload.status.fraction
        : upload.status.kind === "done" || upload.status.kind === "failed"
          ? 1
          : 0),
    0,
  );
  const eventIds = [...new Set(uploads.map((upload) => upload.eventId))];
  const [first] = uploads;
  const state: UploadProgressState =
    first === undefined
      ? { kind: "none" }
      : {
          kind: "shown",
          phase:
            count("waiting") === total
              ? "waiting"
              : done + failed < total
                ? "running"
                : failed > 0
                  ? "failed"
                  : "done",
          done,
          failed,
          total,
          fraction: total === 0 ? 0 : sent / total,
          events:
            eventIds.length === 1
              ? {
                  kind: "one",
                  title: first.eventTitle,
                  albumHref: albumHref(first.eventId),
                }
              : { kind: "several", count: eventIds.length },
          uploads,
          isOpen,
        };
  return {
    state,
    onOpenChange: setOpen,
    onClose: () => {
      setOpen(false);
      clearFinishedUploads();
    },
  };
}
