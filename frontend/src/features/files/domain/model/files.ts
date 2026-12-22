/**
 * A directory or a file. mediaType and size are null for a directory;
 * updatedAt is a UTC timestamp, updatedBy the name of who changed it last.
 */
export type Entry = {
  readonly id: string;
  readonly kind: "directory" | "file";
  readonly name: string;
  readonly mediaType: string | null;
  readonly size: number | null;
  readonly updatedAt: string;
  readonly updatedBy: string;
};

/**
 * A directory above the listed one.
 */
export type Crumb = {
  readonly id: string;
  readonly name: string;
};

/**
 * A directory, or the roots when directory is null, with what the caller
 * may see in it, directories first, then files, each by name. path holds
 * the directories above it from the root down, without itself. canWrite
 * is for display only; the API checks every change again. uploadLimit is
 * the largest file in bytes the host accepts in one upload.
 */
export type Listing = {
  readonly directory: {
    readonly id: string;
    readonly name: string;
    readonly path: readonly Crumb[];
    readonly canWrite: boolean;
  } | null;
  readonly entries: readonly Entry[];
  readonly uploadLimit: number;
};

/**
 * What an upload does when the directory has the name already: refuse
 * and ask, overwrite the existing file in place, or keep both under a
 * numbered name. A directory is never replaced; its name stays taken.
 */
export type ConflictChoice = "ask" | "replace" | "keepBoth";

/**
 * Why a change was refused: the installation is paused for an update,
 * a backup runs, which refuses replacing, the directory is gone or no
 * longer readable, the file is larger than the host accepts, the name is
 * not allowed, or the storage is full.
 */
export type RefusalReason =
  | "maintenance"
  | "backup"
  | "gone"
  | "tooLarge"
  | "invalidName"
  | "noSpace";

/**
 * How an upload ended: the stored file, a name the directory has already,
 * or refused.
 */
export type UploadOutcome =
  | { readonly kind: "uploaded"; readonly entry: Entry }
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: RefusalReason };

/**
 * How creating a directory ended: the new directory, a name the parent
 * has already, or refused.
 */
export type CreateOutcome =
  | { readonly kind: "created"; readonly entry: Entry }
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: RefusalReason };

/**
 * Whether a file is opened in the browser or saved.
 */
export type ContentDisposition = "open" | "download";
