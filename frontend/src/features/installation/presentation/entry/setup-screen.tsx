import type { ReactElement } from "react";
import { useSetupViewModel } from "../view-models/use-setup-view-model";
import { AdministratorView } from "../views/administrator-view";
import { DatabaseView } from "../views/database-view";
import { MigrationView } from "../views/migration-view";
import { SetupCodeView } from "../views/setup-code-view";
import { SetupDoneView } from "../views/setup-done-view";
import { SetupInProgressView } from "../views/setup-in-progress-view";
import { useInstallationFacade } from "./installation-facade-context";

/**
 * The setup screen: setup code, database, tables, and first
 * administrator (ADR 025), each step with its own view. onShowLogin is
 * called from the last view, once the setup is finished.
 */
export function SetupScreen(props: { onShowLogin: () => void }): ReactElement {
  const { state, actions } = useSetupViewModel(
    useInstallationFacade(),
    props.onShowLogin,
  );
  switch (state.step) {
    case "code":
      return (
        <SetupCodeView
          state={state.code}
          onCodeChange={actions.onCodeChange}
          onSubmit={actions.onClaim}
        />
      );
    case "in-progress":
      return <SetupInProgressView />;
    case "database":
      return (
        <DatabaseView
          state={state.database}
          onFieldChange={actions.onDatabaseFieldChange}
          onSubmit={actions.onConfigureDatabase}
        />
      );
    case "migration":
      return (
        <MigrationView state={state.migration} onSubmit={actions.onMigrate} />
      );
    case "administrator":
      return (
        <AdministratorView
          state={state.administrator}
          onFieldChange={actions.onAdministratorFieldChange}
          onSubmit={actions.onCreateAdministrator}
        />
      );
    case "done":
      return <SetupDoneView onShowLogin={actions.onShowLogin} />;
  }
}
