import type { UploadListEntryState } from "../../upload-list/state/upload-list-state.ts";

/**
 * Whether a upload area takes files: enabled, or disabled where the user
 * may only read, such as where the user may only read.
 */
export type UploadAreaState = "enabled" | "disabled";

/** How one upload stands, as the upload list shows it. */
export type UploadAreaUploadState = UploadListEntryState;
