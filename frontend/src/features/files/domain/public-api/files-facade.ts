import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createFilesAssembly } from "../internal/assembly/files-assembly";
import type {
  ConflictChoice,
  ContentDisposition,
  CreateOutcome,
  Crumb,
  DirectoryInfo,
  Entry,
  Grant,
  GrantChange,
  GrantLevel,
  GroupOption,
  Listing,
  RefusalReason,
  SetGrantsOutcome,
  UploadOutcome,
} from "../model/files";

/** A directory or a file. */
export type FileEntry = Entry;

/** A directory above the listed one. */
export type FileCrumb = Crumb;

/** A directory, or the roots, with what the caller may see in it. */
export type FileListing = Listing;

/** What an upload does when the directory has the name already. */
export type FileConflictChoice = ConflictChoice;

/** Why a change was refused. */
export type FileRefusalReason = RefusalReason;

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
  list(directoryId: string | null): Promise<FileListing | null>;
  /** Creates a directory in the parent, or a root for null. */
  createDirectory(
    parentId: string | null,
    name: string,
  ): Promise<FileCreateOutcome>;
  /** Uploads a file into the directory, reporting the bytes sent. */
  upload(
    directoryId: string,
    file: File,
    onConflict: FileConflictChoice,
    onProgress: (sent: number, total: number) => void,
  ): Promise<FileUploadOutcome>;
  /** Whether the browser can show the file itself. */
  isViewable(entry: FileEntry): boolean;
  /** The address of a file's content, opened in the browser or saved. */
  contentUrl(entry: FileEntry, disposition: FileContentDisposition): string;
  /**
   * The grants of a directory and what it holds; null when the directory
   * is missing or the caller may not read it.
   */
  directoryInfo(directoryId: string): Promise<FileDirectoryInfo | null>;
  /** Replaces every grant of the directory. */
  setGrants(
    directoryId: string,
    grants: readonly FileGrantChange[],
  ): Promise<FileSetGrantsOutcome>;
  /** The positions and statuses whose name contains the query. */
  searchGroups(query: string): Promise<readonly FileGroupOption[]>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createFilesFacade(rpc: RpcClient): FilesFacade {
  const assembly = createFilesAssembly(rpc);
  const gateway = () => assembly.gateway();
  return {
    list: (directoryId) => gateway().list(directoryId),
    createDirectory: (parentId, name) =>
      gateway().createDirectory(parentId, name.trim()),
    upload: (directoryId, file, onConflict, onProgress) =>
      gateway().upload(directoryId, file, onConflict, onProgress),
    isViewable: (entry) =>
      entry.kind === "file" && VIEWABLE.has(entry.mediaType ?? ""),
    contentUrl: (entry, disposition) =>
      gateway().contentUrl(entry, disposition),
    directoryInfo: (directoryId) => gateway().directoryInfo(directoryId),
    setGrants: (directoryId, grants) =>
      gateway().setGrants(directoryId, grants),
    searchGroups: (query) => gateway().searchGroups(query.trim()),
  };
}
