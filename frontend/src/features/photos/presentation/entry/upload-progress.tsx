import type { ReactElement } from "react";
import { useUploadProgress } from "../view-models/use-upload-progress";
import { UploadProgressView } from "../views/upload-progress-view";

/**
 * The progress of photo uploads, for the app shell to show on every page;
 * albumHref is the address of an album.
 */
export function PhotosUploadProgress(props: {
  albumHref: (eventId: string) => string;
}): ReactElement {
  const viewModel = useUploadProgress(props.albumHref);
  return <UploadProgressView {...viewModel} />;
}
