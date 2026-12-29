import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createFilesAssembly } from "../internal/assembly/files-assembly";
import type {
  ActivityEntry,
  ActivityGroupChange,
  ActivityPage,
  ChangeRefusalReason,
  ConflictChoice,
  ContentDisposition,
  CreateOutcome,
  Crumb,
  DeleteOutcome,
  DeletePreviewOutcome,
  DirectoryInfo,
  Entry,
  Grant,
  GrantChange,
  GrantLevel,
  GroupOption,
  FileSearch as FileSearchModel,
  FilesSettings,
  Listing,
  MoveOutcome,
  MovePreview,
  MovePreviewOutcome,
  RefusalReason,
  RenameOutcome,
  SearchHit,
  SearchPage,
  SetGrantsOutcome,
  SettingsSaveOutcome,
  UploadOutcome,
  UploadProgress,
  Usage,
} from "../model/files";

/** A directory or a file. */
export type FileEntry = Entry;

/** A search of the directories and files the caller may read. */
export type FileSearch = FileSearchModel;

/** A directory or a file a search found, with where it lies. */
export type FileSearchHit = SearchHit;

/** A page of what a file search found. */
export type FoundFiles = SearchPage;

/** A directory above the listed one. */
export type FileCrumb = Crumb;

/** A directory, or the roots, with what the caller may see in it. */
export type FileListing = Listing;

/** What an upload does when the directory has the name already. */
export type FileConflictChoice = ConflictChoice;

/** Why a change was refused. */
export type FileRefusalReason = RefusalReason;

/** What an upload reports on its way. */
export type FileUploadProgress = UploadProgress;

/** How an upload ended. */
export type FileUploadOutcome = UploadOutcome;

/** How creating a directory ended. */
export type FileCreateOutcome = CreateOutcome;

/** Whether a file is opened in the browser or saved. */
export type FileContentDisposition = ContentDisposition;

/** What a grant allows on its directory: write includes read. */
export type FileGrantLevel = GrantLevel;

/** A group's access to a directory. */
export type FileGrant = Grant;

/** One grant to set. */
export type FileGrantChange = GrantChange;

/** The grants of a directory and what it holds. */
export type FileDirectoryInfo = DirectoryInfo;

/** A group that can be granted. */
export type FileGroupOption = GroupOption;

/** How setting grants ended. */
export type FileSetGrantsOutcome = SetGrantsOutcome;

/** Why renaming, moving, or deleting was refused. */
export type FileChangeRefusalReason = ChangeRefusalReason;

/** How renaming ended. */
export type FileRenameOutcome = RenameOutcome;

/** What moving would change. */
export type FileMovePreview = MovePreview;

/** The preview of a move, or why it was refused. */
export type FileMovePreviewOutcome = MovePreviewOutcome;

/** How moving ended. */
export type FileMoveOutcome = MoveOutcome;

/** What deleting would remove, or why it was refused. */
export type FileDeletePreviewOutcome = DeletePreviewOutcome;

/** How deleting ended. */
export type FileDeleteOutcome = DeleteOutcome;

/** One change of the activity log. */
export type FileActivityEntry = ActivityEntry;

/** A group's access before and after a change of grants. */
export type FileActivityGroupChange = ActivityGroupChange;

/** A page of the activity log. */
export type FileActivityPage = ActivityPage;

/** The bytes each Ablage takes, and the free space. */
export type FileUsage = Usage;

/** The settings of the Dateiablage. */
export type FileSettings = FilesSettings;

/** How saving the settings ended. */
export type FileSettingsSaveOutcome = SettingsSaveOutcome;

/** The fewest and most months the activity log keeps its entries. */
export const ACTIVITY_RETENTION_MONTHS = { min: 1, max: 120 } as const;

/**
 * The months of the activity log's retention as typed, or null when they
 * are no whole number from 1 to 120.
 */
export function retentionMonthsOf(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const months = Number(trimmed);
  return months >= ACTIVITY_RETENTION_MONTHS.min &&
    months <= ACTIVITY_RETENTION_MONTHS.max
    ? months
    : null;
}

/**
 * The media types a browser shows itself, which the content delivery
 * sends inline; every other file is only downloaded.
 */
const VIEWABLE = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

/**
 * The Files feature for the rest of the frontend (Dateiablage): the
 * directories the caller may read, new directories, uploads, and the
 * addresses of the files' content.
 */
export type FilesFacade = {
  /**
   * The directory, or the roots for null; null when the directory is
   * missing or the caller may not read it, which look the same.
   */
  list(
    directoryId: string | null,
    signal: AbortSignal,
  ): Promise<RequestResult<FileListing | null>>;
  /**
   * A page of the directories and files the search finds among those
   * the caller may read along their whole path (PRD 011).
   */
  search(
    search: FileSearch,
    signal: AbortSignal,
  ): Promise<RequestResult<FoundFiles>>;
  /** Creates a directory in the parent, or a root for null. */
  createDirectory(
    parentId: string | null,
    name: string,
  ): Promise<FileCreateOutcome>;
  /**
   * Uploads a file into the directory, reporting when it starts, as it
   * may wait for its turn, and the bytes sent.
   */
  upload(
    directoryId: string,
    file: File,
    onConflict: FileConflictChoice,
    progress: FileUploadProgress,
  ): Promise<FileUploadOutcome>;
  /** Whether the browser can show the file itself. */
  isViewable(entry: FileEntry): boolean;
  /** The address of a file's content, opened in the browser or saved. */
  contentUrl(entry: FileEntry, disposition: FileContentDisposition): string;
  /**
   * The grants of a directory and what it holds; null when the directory
   * is missing or the caller may not read it.
   */
  directoryInfo(
    directoryId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<FileDirectoryInfo | null>>;
  /** Replaces every grant of the directory. */
  setGrants(
    directoryId: string,
    grants: readonly FileGrantChange[],
  ): Promise<FileSetGrantsOutcome>;
  /** The positions and statuses whose name contains the query. */
  searchGroups(
    query: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly FileGroupOption[]>>;
  /** Gives a directory or a file a new name in its directory. */
  rename(id: string, name: string): Promise<FileRenameOutcome>;
  /** What moving the items into the target would change. */
  previewMove(
    ids: readonly string[],
    targetId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<FileMovePreviewOutcome>>;
  /** Moves the items into the target directory. */
  move(
    ids: readonly string[],
    targetId: string,
    onConflict: FileConflictChoice,
  ): Promise<FileMoveOutcome>;
  /** How many files and directories deleting the items would remove. */
  previewDelete(
    ids: readonly string[],
    signal: AbortSignal,
  ): Promise<RequestResult<FileDeletePreviewOutcome>>;
  /** Deletes the items with everything below them, for good. */
  delete(ids: readonly string[]): Promise<FileDeleteOutcome>;
  /** A page of the activity log, newest first; the first for null. */
  activity(
    cursor: string | null,
    signal: AbortSignal,
  ): Promise<RequestResult<FileActivityPage>>;
  /** The bytes each Ablage takes, and the free space. */
  usage(signal: AbortSignal): Promise<RequestResult<FileUsage>>;
  /** The settings of the Dateiablage. */
  settings(signal: AbortSignal): Promise<RequestResult<FileSettings>>;
  /** Saves the settings of the Dateiablage. */
  saveSettings(settings: FileSettings): Promise<FileSettingsSaveOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createFilesFacade(rpc: RpcClient): FilesFacade {
  const assembly = createFilesAssembly(rpc);
  const gateway = () => assembly.gateway();
  return {
    list: (directoryId, signal) => gateway().list(directoryId, signal),
    search: (search, signal) => gateway().search(search, signal),
    createDirectory: (parentId, name) =>
      gateway().createDirectory(parentId, name.trim()),
    upload: (directoryId, file, onConflict, progress) =>
      gateway().upload(directoryId, file, onConflict, progress),
    isViewable: (entry) =>
      entry.kind === "file" && VIEWABLE.has(entry.mediaType ?? ""),
    contentUrl: (entry, disposition) =>
      gateway().contentUrl(entry, disposition),
    directoryInfo: (directoryId, signal) =>
      gateway().directoryInfo(directoryId, signal),
    setGrants: (directoryId, grants) =>
      gateway().setGrants(directoryId, grants),
    searchGroups: (query, signal) =>
      gateway().searchGroups(query.trim(), signal),
    rename: (id, name) => gateway().rename(id, name.trim()),
    previewMove: (ids, targetId, signal) =>
      gateway().previewMove(ids, targetId, signal),
    move: (ids, targetId, onConflict) =>
      gateway().move(ids, targetId, onConflict),
    previewDelete: (ids, signal) => gateway().previewDelete(ids, signal),
    delete: (ids) => gateway().delete(ids),
    activity: (cursor, signal) => gateway().activity(cursor, signal),
    usage: (signal) => gateway().usage(signal),
    settings: (signal) => gateway().settings(signal),
    saveSettings: (settings) => gateway().saveSettings(settings),
  };
}
