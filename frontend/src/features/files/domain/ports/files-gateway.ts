import type {
  ConflictChoice,
  ContentDisposition,
  CreateOutcome,
  DirectoryInfo,
  Entry,
  GrantChange,
  GroupOption,
  Listing,
  SetGrantsOutcome,
  UploadOutcome,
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
  list(directoryId: string | null): Promise<Listing | null>;
  createDirectory(
    parentId: string | null,
    name: string,
  ): Promise<CreateOutcome>;
  upload(
    directoryId: string,
    file: File,
    onConflict: ConflictChoice,
    onProgress: (sent: number, total: number) => void,
  ): Promise<UploadOutcome>;
  /** The address of a file's content, opened in the browser or saved. */
  contentUrl(entry: Entry, disposition: ContentDisposition): string;
  /**
   * The grants of a directory and what it holds; null when the directory
   * is missing or the caller may not read it.
   */
  directoryInfo(directoryId: string): Promise<DirectoryInfo | null>;
  /** Replaces every grant of the directory. */
  setGrants(
    directoryId: string,
    grants: readonly GrantChange[],
  ): Promise<SetGrantsOutcome>;
  /** The positions and statuses whose name contains the query. */
  searchGroups(query: string): Promise<readonly GroupOption[]>;
};
