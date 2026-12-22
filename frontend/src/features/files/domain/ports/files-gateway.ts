import type {
  ConflictChoice,
  ContentDisposition,
  CreateOutcome,
  Entry,
  Listing,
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
};
