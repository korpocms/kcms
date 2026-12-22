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

/**
 * What a grant allows on its directory: write includes read.
 */
export type GrantLevel = "read" | "write";

/**
 * The group of a grant: a position or a status. A stale group no longer
 * exists and has neither name nor kind; an archived one can no longer be
 * chosen, but its grant stays in effect.
 */
export type GrantedGroup = {
  readonly ref: string;
  readonly name: string;
  readonly kind: string;
  readonly archived: boolean;
  readonly stale: boolean;
};

/**
 * A group's access to a directory.
 */
export type Grant = {
  readonly group: GrantedGroup;
  readonly level: GrantLevel;
};

/**
 * The grants of a directory and what it holds directly, as far as the
 * caller may see it. canEditGrants is for display only; the API checks
 * every change again. Stale grants are listed only to those who may edit.
 */
export type DirectoryInfo = {
  readonly grants: readonly Grant[];
  readonly canEditGrants: boolean;
  readonly files: number;
  readonly directories: number;
  readonly size: number;
  readonly createdAt: string;
  readonly createdBy: string;
  readonly updatedAt: string;
  readonly updatedBy: string;
};

/**
 * A group that can be granted, as the group search finds it.
 */
export type GroupOption = {
  readonly ref: string;
  readonly name: string;
  readonly kind: string;
};

/**
 * One grant to set: the group's reference and its level.
 */
export type GrantChange = {
  readonly groupRef: string;
  readonly level: GrantLevel;
};

/**
 * How setting grants ended: the grants now in effect, or refused because
 * the directory is gone, a group no longer exists, or the installation
 * is paused for an update.
 */
export type SetGrantsOutcome =
  | { readonly kind: "saved"; readonly grants: readonly Grant[] }
  | {
      readonly kind: "refused";
      readonly reason: "gone" | "unknownGroup" | "maintenance";
    };
