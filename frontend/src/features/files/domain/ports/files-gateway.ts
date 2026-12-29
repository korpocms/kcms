import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  ActivityPage,
  ConflictChoice,
  ContentDisposition,
  CreateOutcome,
  DeleteOutcome,
  DeletePreviewOutcome,
  DirectoryInfo,
  Entry,
  GrantChange,
  GroupOption,
  Listing,
  MoveOutcome,
  MovePreviewOutcome,
  RenameOutcome,
  SearchPage,
  SetGrantsOutcome,
  FileSearch,
  FilesSettings,
  SettingsSaveOutcome,
  UploadOutcome,
  UploadProgress,
  Usage,
} from "../model/files";

/**
 * The Files operations of the API and the addresses of the files'
 * content, which the data access layer implements.
 */
export type FilesGateway = {
  /**
   * The directory, or the roots for null; null as well when the directory
   * is missing or the caller may not read it, which look the same.
   */
  list(
    directoryId: string | null,
    signal: AbortSignal,
  ): Promise<RequestResult<Listing | null>>;
  /** A page of the directories and files the search finds. */
  search(
    search: FileSearch,
    signal: AbortSignal,
  ): Promise<RequestResult<SearchPage>>;
  createDirectory(
    parentId: string | null,
    name: string,
  ): Promise<CreateOutcome>;
  upload(
    directoryId: string,
    file: File,
    onConflict: ConflictChoice,
    progress: UploadProgress,
  ): Promise<UploadOutcome>;
  /** The address of a file's content, opened in the browser or saved. */
  contentUrl(entry: Entry, disposition: ContentDisposition): string;
  /**
   * The grants of a directory and what it holds; null when the directory
   * is missing or the caller may not read it.
   */
  directoryInfo(
    directoryId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<DirectoryInfo | null>>;
  /** Replaces every grant of the directory. */
  setGrants(
    directoryId: string,
    grants: readonly GrantChange[],
  ): Promise<SetGrantsOutcome>;
  /** The positions and statuses whose name contains the query. */
  searchGroups(
    query: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly GroupOption[]>>;
  /** Gives a directory or a file a new name in its directory. */
  rename(id: string, name: string): Promise<RenameOutcome>;
  /** What moving the items into the target would change. */
  previewMove(
    ids: readonly string[],
    targetId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<MovePreviewOutcome>>;
  /** Moves the items into the target directory. */
  move(
    ids: readonly string[],
    targetId: string,
    onConflict: ConflictChoice,
  ): Promise<MoveOutcome>;
  /** How many files and directories deleting the items would remove. */
  previewDelete(
    ids: readonly string[],
    signal: AbortSignal,
  ): Promise<RequestResult<DeletePreviewOutcome>>;
  /** Deletes the items with everything below them, for good. */
  delete(ids: readonly string[]): Promise<DeleteOutcome>;
  /** A page of the activity log, the first for a null cursor. */
  activity(
    cursor: string | null,
    signal: AbortSignal,
  ): Promise<RequestResult<ActivityPage>>;
  /** The bytes each Ablage takes, and the free space. */
  usage(signal: AbortSignal): Promise<RequestResult<Usage>>;
  /** The settings of the Dateiablage. */
  settings(signal: AbortSignal): Promise<RequestResult<FilesSettings>>;
  /** Saves the settings of the Dateiablage. */
  saveSettings(settings: FilesSettings): Promise<SettingsSaveOutcome>;
};
