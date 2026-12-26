import type { FilesFacade } from "../../domain/public-api/files-facade";

/**
 * The ID of the folder at a path of names joined by "/", such as
 * "Vorstand/Protokolle", walking down from the top one level at a time and
 * ignoring case; null when a level is missing or may not be read.
 */
export async function folderIdOf(
  facade: FilesFacade,
  path: string,
): Promise<string | null> {
  const names = path.split("/").filter((name) => name.trim() !== "");
  let directoryId: string | null = null;
  for (const name of names) {
    const listing = await facade.list(directoryId);
    const folder = listing?.entries.find(
      (entry) =>
        entry.kind === "directory" &&
        entry.name.localeCompare(name, "de-DE", { sensitivity: "base" }) === 0,
    );
    if (folder === undefined) {
      return null;
    }
    directoryId = folder.id;
  }
  return directoryId;
}
