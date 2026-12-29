import type { RequestFailure } from "../../../../core/result/public-api/request-result";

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
 * What an upload reports on its way: that it started, as it may wait for
 * its turn before, and then the bytes sent.
 */
export type UploadProgress = {
  readonly onStart: () => void;
  readonly onProgress: (sent: number, total: number) => void;
};

/**
 * How an upload ended: the stored file, a name the directory has already,
 * refused, or failed.
 */
export type UploadOutcome =
  | { readonly kind: "uploaded"; readonly entry: Entry }
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: RefusalReason }
  | RequestFailure;

/**
 * How creating a directory ended: the new directory, a name the parent
 * has already, refused, or failed.
 */
export type CreateOutcome =
  | { readonly kind: "created"; readonly entry: Entry }
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: RefusalReason }
  | RequestFailure;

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
 * How setting grants ended: the grants now in effect, refused because
 * the directory is gone, a group no longer exists, or the installation
 * is paused for an update, or failed.
 */
export type SetGrantsOutcome =
  | { readonly kind: "saved"; readonly grants: readonly Grant[] }
  | {
      readonly kind: "refused";
      readonly reason: "gone" | "unknownGroup" | "maintenance";
    }
  | RequestFailure;

/**
 * Why renaming, moving, or deleting was refused: an item or the target is
 * gone or no longer readable, the caller may not write there, the name is
 * not allowed, a directory would move into itself or below itself, a
 * backup runs, or the installation is paused for an update.
 */
export type ChangeRefusalReason =
  | "gone"
  | "notPermitted"
  | "invalidName"
  | "intoOwnSubtree"
  | "backup"
  | "maintenance";

/**
 * How renaming ended: the renamed entry, a name the directory has
 * already, refused, or failed.
 */
export type RenameOutcome =
  | { readonly kind: "renamed"; readonly entry: Entry }
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: ChangeRefusalReason }
  | RequestFailure;

/**
 * What moving would change: the groups that would gain or lose read
 * access to the moved items, and the names the target holds already.
 */
export type MovePreview = {
  readonly gains: readonly GroupOption[];
  readonly loses: readonly GroupOption[];
  readonly conflicts: readonly string[];
};

/**
 * The preview of a move, or why it was refused.
 */
export type MovePreviewOutcome =
  | { readonly kind: "preview"; readonly preview: MovePreview }
  | { readonly kind: "refused"; readonly reason: ChangeRefusalReason };

/**
 * How moving ended: the moved entries, a name the target has already
 * that was not to be replaced, refused, or failed.
 */
export type MoveOutcome =
  | { readonly kind: "moved"; readonly entries: readonly Entry[] }
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: ChangeRefusalReason }
  | RequestFailure;

/**
 * How many files and directories deleting would remove, counting the
 * whole subtrees, or why it was refused.
 */
export type DeletePreviewOutcome =
  | {
      readonly kind: "preview";
      readonly files: number;
      readonly directories: number;
    }
  | { readonly kind: "refused"; readonly reason: ChangeRefusalReason };

/**
 * How deleting ended: the number of deleted items, refused, or failed.
 */
export type DeleteOutcome =
  | { readonly kind: "deleted"; readonly deleted: number }
  | { readonly kind: "refused"; readonly reason: ChangeRefusalReason }
  | RequestFailure;

/**
 * A group's access before and after a change of grants: read or write,
 * or null for none. An empty name is a group that no longer exists.
 */
export type ActivityGroupChange = {
  readonly name: string;
  readonly before: string | null;
  readonly after: string | null;
};

/**
 * One change of the activity log. person is null for the system;
 * occurredAt is a UTC timestamp. detail holds what the action has: the
 * counts of a deletion, the sizes of a replacement, the target path of a
 * move, or the group changes of grants.
 */
export type ActivityEntry = {
  readonly id: string;
  readonly occurredAt: string;
  readonly person: string | null;
  readonly action: "delete" | "replace" | "move" | "grants" | "revoke";
  readonly path: string;
  readonly detail: {
    readonly files: number | null;
    readonly directories: number | null;
    readonly previousSize: number | null;
    readonly size: number | null;
    readonly to: string | null;
    readonly groups: readonly ActivityGroupChange[];
  };
};

/**
 * A page of the activity log, newest first, and the cursor of the next
 * one, or null at the end.
 */
export type ActivityPage = {
  readonly entries: readonly ActivityEntry[];
  readonly nextCursor: string | null;
};

/**
 * The bytes each Ablage takes, and the free space of the storage, or null
 * when the host does not tell.
 */
export type Usage = {
  readonly roots: readonly {
    readonly id: string;
    readonly name: string;
    readonly size: number;
  }[];
  readonly freeBytes: number | null;
};

/**
 * The settings of the Dateiablage: how many months the activity log
 * keeps its entries, from 1 to 120.
 */
export type FilesSettings = {
  readonly activityRetentionMonths: number;
};

/**
 * How saving the settings ended: saved, rejected as out of range, or
 * failed.
 */
export type SettingsSaveOutcome =
  | { readonly kind: "saved" }
  | { readonly kind: "rejected" }
  | RequestFailure;

/**
 * One filter of a file search: a node matches one of the values, or,
 * negated, none of them.
 */
export type SearchFilter = {
  readonly values: readonly string[];
  readonly negated: boolean;
};

/**
 * Days from the first to the last, both included, YYYY-MM-DD in the
 * time zone of the instance; a missing side is open.
 */
export type SearchDateRange = {
  readonly from?: string;
  readonly to?: string;
};

/** What a file search can be sorted by. */
export type SearchSortField =
  | "relevance"
  | "name"
  | "changed"
  | "changedBy"
  | "by"
  | "size"
  | "uploaded";

/**
 * A search of the directories and files the caller may read (PRD 011):
 * every word, phrase, filter, and date must hold, no excluded word may.
 * Filters of one kind combine with AND, the values of one filter with
 * OR. folders are names or paths such as Vorstand/Protokolle the nodes
 * lie below, formats file extensions without the dot. The page starts
 * at offset and holds at most limit entries.
 */
export type FileSearch = {
  readonly words: readonly string[];
  readonly phrases: readonly string[];
  readonly excluded: readonly string[];
  readonly folders: readonly SearchFilter[];
  readonly uploadedBy: readonly SearchFilter[];
  readonly changedBy: readonly SearchFilter[];
  readonly formats: readonly SearchFilter[];
  readonly uploaded: readonly SearchDateRange[];
  readonly changed: readonly SearchDateRange[];
  readonly sort: {
    readonly field: SearchSortField;
    readonly direction: "asc" | "desc";
  };
  readonly offset: number;
  readonly limit: number;
};

/**
 * A directory or a file a search found: the entry, the directory it lies
 * in (null for an Ablage), the names of the directories from the Ablage
 * down to that one, and the parts of the name that matched as
 * [start, end) ranges in UTF-16 code units; guessed when the name only
 * resembles the words in spelling or sound.
 */
export type SearchHit = Entry & {
  readonly directoryId: string | null;
  readonly path: readonly string[];
  readonly highlights: readonly (readonly [number, number])[];
  readonly guessed: boolean;
};

/** A page of what a file search found, and how many match in all. */
export type SearchPage = {
  readonly entries: readonly SearchHit[];
  readonly total: number;
};
