import type { ReactElement, ReactNode } from "react";
import { useSemesterSettingsViewModel } from "../view-models/use-semester-settings-view-model";
import {
  SemesterSettingsView,
  useSemesterSettingsIntro,
} from "../views/semester-settings-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The semester settings as a section of the host's settings page: the
 * handover period around the turn of the semester (PRD 005). Needs
 * semesters.manage; the host places it only for users who hold it.
 */
export function useSemesterSettingsSection(): {
  readonly title: string;
  readonly description: string;
  readonly fields: ReactNode;
} {
  return { ...useSemesterSettingsIntro(), fields: <SemesterSettingsSection /> };
}

function SemesterSettingsSection(): ReactElement {
  const viewModel = useSemesterSettingsViewModel(useSemestersFacade());
  return <SemesterSettingsView {...viewModel} />;
}
