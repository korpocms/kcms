import type { ReactNode } from "react";
import { useDirectoryInfoViewModel } from "../view-models/use-directory-info-view-model";
import { useEntryChangesViewModel } from "../view-models/use-entry-changes-view-model";
import {
  type FilesNavigation,
  useFilesViewModel,
} from "../view-models/use-files-view-model";
import { FilesView } from "../views/files-view";
import { useFilesFacade } from "./files-facade-context";

/**
 * The Dateiablage at the directory, or at the top without one, or missing
 * when the directory does not exist or the user may not read it.
 * canCreateRoot offers new Ablagen to holders of files.manage. people are
 * the names von: and geändert-von: offer.
 */
export function FilesScreen(props: {
  directoryId: string | undefined;
  canCreateRoot: boolean;
  people: readonly string[];
  navigation: FilesNavigation;
  missing: ReactNode;
}): ReactNode {
  // A directory of its own starts without the uploads and the dialog of
  // the one shown before.
  const directoryId = props.directoryId ?? null;
  return (
    <Directory key={directoryId ?? ""} {...props} directoryId={directoryId} />
  );
}

function Directory(props: {
  directoryId: string | null;
  canCreateRoot: boolean;
  people: readonly string[];
  navigation: FilesNavigation;
  missing: ReactNode;
}): ReactNode {
  const viewModel = useFilesViewModel(
    useFilesFacade(),
    props.directoryId,
    props.canCreateRoot,
    props.navigation,
    props.people,
  );
  const info = useDirectoryInfoViewModel(useFilesFacade());
  const changes = useEntryChangesViewModel(useFilesFacade(), props.directoryId);
  return viewModel === "missing" ? (
    props.missing
  ) : (
    <FilesView {...viewModel} {...info} changes={changes} />
  );
}
