import type { ReactElement, ReactNode } from "react";
import { useFilesSettingsViewModel } from "../view-models/use-files-settings-view-model";
import {
  FilesSettingsView,
  useFilesSettingsIntro,
} from "../views/files-settings-view";
import { useFilesFacade } from "./files-facade-context";

/**
 * The Dateiablage as a section of the host's settings page: the retention
 * of the activity log, the storage per Ablage, and the activity log.
 * Needs files.manage; the host places it only for users who hold it.
 */
export function useFilesSettingsSection(): {
  readonly title: string;
  readonly description: string;
  readonly fields: ReactNode;
} {
  return { ...useFilesSettingsIntro(), fields: <FilesSettingsSection /> };
}

function FilesSettingsSection(): ReactElement {
  const viewModel = useFilesSettingsViewModel(useFilesFacade());
  return <FilesSettingsView {...viewModel} />;
}
