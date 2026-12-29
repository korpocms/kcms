import { useReducer } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useLoadedRead } from "../../../../core/query/public-api/use-read";
import type { InstallationFacade } from "../../domain/public-api/installation-facade";
import type {
  InstallationStatus,
  StepInterrupted,
  SuggestedDatabase,
} from "../../domain/public-api/installation-setup";
import type {
  AdministratorField,
  AdministratorState,
  AdministratorStatus,
} from "../views/administrator-view";
import type {
  DatabaseField,
  DatabaseState,
  DatabaseStatus,
} from "../views/database-view";
import type { MigrationState, MigrationStatus } from "../views/migration-view";
import type { SetupCodeState, SetupCodeStatus } from "../views/setup-code-view";
import { setupStatusRead } from "./setup-status-query";

/**
 * The step of the setup the screen shows, with the state of its view.
 */
export type SetupState =
  | { readonly step: "code"; readonly code: SetupCodeState }
  | { readonly step: "in-progress" }
  | { readonly step: "database"; readonly database: DatabaseState }
  | { readonly step: "migration"; readonly migration: MigrationState }
  | {
      readonly step: "administrator";
      readonly administrator: AdministratorState;
    }
  | { readonly step: "done" };

/**
 * What the user can do on the setup screen.
 */
export type SetupActions = {
  readonly onCodeChange: (code: string) => void;
  readonly onClaim: () => void;
  readonly onDatabaseFieldChange: (field: DatabaseField, value: string) => void;
  readonly onConfigureDatabase: () => void;
  readonly onMigrate: () => void;
  readonly onAdministratorFieldChange: (
    field: AdministratorField,
    value: string,
  ) => void;
  readonly onCreateAdministrator: () => void;
  readonly onShowLogin: () => void;
};

/** The port of MariaDB and MySQL unless the host says otherwise. */
const DEFAULT_PORT = "3306";
const MAXIMUM_PORT = 65535;
/** The limits of the Installation API spec and ADR 030. */
const MINIMUM_PASSWORD_LENGTH = 12;
const MAXIMUM_PASSWORD_LENGTH = 128;
const MAXIMUM_DISPLAY_NAME_LENGTH = 100;

/**
 * The input and the last result of every step. Which step is shown comes
 * from the setup state of the server.
 */
type Forms = {
  readonly code: SetupCodeState;
  readonly database: DatabaseState;
  readonly migration: MigrationStatus;
  readonly administrator: AdministratorState;
};

type Action =
  | { readonly kind: "code-changed"; readonly code: string }
  | { readonly kind: "code-missing" }
  | { readonly kind: "code-status"; readonly status: SetupCodeStatus }
  | { readonly kind: "claimed"; readonly status: InstallationStatus }
  | {
      readonly kind: "database-changed";
      readonly field: DatabaseField;
      readonly value: string;
    }
  | {
      readonly kind: "database-rejected-before-sending";
      readonly problems: DatabaseState["problems"];
    }
  | { readonly kind: "database-status"; readonly status: DatabaseStatus }
  | { readonly kind: "migration-status"; readonly status: MigrationStatus }
  | {
      readonly kind: "administrator-changed";
      readonly field: AdministratorField;
      readonly value: string;
    }
  | {
      readonly kind: "administrator-rejected-before-sending";
      readonly problems: AdministratorState["problems"];
    }
  | {
      readonly kind: "administrator-status";
      readonly status: AdministratorStatus;
    }
  | { readonly kind: "claim-lost" };

const NO_DATABASE_PROBLEMS: DatabaseState["problems"] = {
  host: "none",
  port: "none",
  name: "none",
  user: "none",
};

const NO_ADMINISTRATOR_PROBLEMS: AdministratorState["problems"] = {
  email: "none",
  displayName: "none",
  password: "none",
  passwordConfirmation: "none",
};

/**
 * The state and actions of the setup screen. The step follows the setup
 * state of the server, which every step answers with. Each form checks its
 * input before sending; the server decides everything else. A step refused
 * because the claim ended or the setup moved on loads the state again.
 */
export function useSetupViewModel(
  facade: InstallationFacade,
  onShowLogin: () => void,
): { readonly state: SetupState; readonly actions: SetupActions } {
  const cache = useReadCache();
  const status = useLoadedRead(setupStatusRead(facade));
  const [forms, dispatch] = useReducer(reduce, status, initialForms);

  const advance = (next: InstallationStatus): void => {
    cache.set(setupStatusRead(facade), next);
  };
  const interrupted = (interruption: StepInterrupted): void => {
    if (interruption.kind === "claim-missing") {
      dispatch({ kind: "claim-lost" });
    }
    void cache.invalidate(setupStatusRead(facade).key);
  };

  const claim = useChange({
    // Takes no input, as the cache would keep the secret with it; so do the
    // steps with a password.
    run: () => facade.claim(forms.code.code),
    onOutcome: (result) => {
      switch (result.kind) {
        case "claimed":
          dispatch({ kind: "claimed", status: result.status });
          advance(result.status);
          return;
        case "wrong-code":
          dispatch({ kind: "code-status", status: { kind: "wrong-code" } });
          return;
        case "throttled":
          dispatch({
            kind: "code-status",
            status: {
              kind: "throttled",
              retryAfterSeconds: result.retryAfterSeconds,
            },
          });
          return;
        case "wrong-state":
          dispatch({ kind: "code-status", status: { kind: "idle" } });
          interrupted(result);
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          dispatch({ kind: "code-status", status: { kind: "failed" } });
          return;
        default:
          result satisfies never;
      }
    },
  });

  const configureDatabase = useChange({
    run: () => {
      const { host, port, name, user, password } = forms.database.values;
      return facade.configureDatabase({
        host,
        port: Number.parseInt(port, 10),
        name,
        user,
        password,
      });
    },
    onOutcome: (result) => {
      switch (result.kind) {
        case "configured":
          dispatch({ kind: "database-status", status: { kind: "idle" } });
          advance(result.status);
          return;
        case "connection-failed":
          dispatch({
            kind: "database-status",
            status: { kind: "connection-failed" },
          });
          return;
        case "privilege-missing":
          dispatch({
            kind: "database-status",
            status: { kind: "privilege-missing" },
          });
          return;
        case "claim-missing":
        case "wrong-state":
          dispatch({ kind: "database-status", status: { kind: "idle" } });
          interrupted(result);
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          dispatch({ kind: "database-status", status: { kind: "failed" } });
          return;
        default:
          result satisfies never;
      }
    },
  });

  const migrate = useChange({
    run: () => facade.migrate(),
    onOutcome: (result) => {
      dispatch({ kind: "migration-status", status: { kind: "idle" } });
      switch (result.kind) {
        case "migrated":
          dispatch({
            kind: "administrator-status",
            status: { kind: "migrated" },
          });
          advance(result.status);
          return;
        case "claim-missing":
        case "wrong-state":
          interrupted(result);
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          dispatch({ kind: "migration-status", status: { kind: "failed" } });
          return;
        default:
          result satisfies never;
      }
    },
  });

  const createAdministrator = useChange({
    run: () => {
      const { email, displayName, password } = forms.administrator.values;
      return facade.createAdministrator({ email, displayName, password });
    },
    onOutcome: (result) => {
      switch (result.kind) {
        case "created":
          dispatch({ kind: "administrator-status", status: { kind: "idle" } });
          advance(result.status);
          return;
        case "rejected":
          dispatch({
            kind: "administrator-status",
            status: { kind: "rejected" },
          });
          return;
        case "claim-missing":
        case "wrong-state":
          dispatch({ kind: "administrator-status", status: { kind: "idle" } });
          interrupted(result);
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          dispatch({
            kind: "administrator-status",
            status: { kind: "failed" },
          });
          return;
        default:
          result satisfies never;
      }
    },
  });

  return {
    state: stateOf(status, forms),
    actions: {
      onCodeChange: (code) => dispatch({ kind: "code-changed", code }),
      onClaim: () => {
        if (claim.isRunning) {
          return;
        }
        if (forms.code.code.trim() === "") {
          dispatch({ kind: "code-missing" });
          return;
        }
        dispatch({ kind: "code-status", status: { kind: "submitting" } });
        claim.start();
      },
      onDatabaseFieldChange: (field, value) =>
        dispatch({ kind: "database-changed", field, value }),
      onConfigureDatabase: () => {
        if (configureDatabase.isRunning) {
          return;
        }
        const problems = databaseProblems(forms.database.values);
        if (!hasNoProblem(problems)) {
          dispatch({ kind: "database-rejected-before-sending", problems });
          return;
        }
        dispatch({ kind: "database-status", status: { kind: "submitting" } });
        configureDatabase.start();
      },
      onMigrate: () => {
        if (!migrate.isRunning) {
          dispatch({ kind: "migration-status", status: { kind: "running" } });
          migrate.start();
        }
      },
      onAdministratorFieldChange: (field, value) =>
        dispatch({ kind: "administrator-changed", field, value }),
      onCreateAdministrator: () => {
        if (createAdministrator.isRunning) {
          return;
        }
        const problems = administratorProblems(forms.administrator.values);
        if (!hasNoProblem(problems)) {
          dispatch({ kind: "administrator-rejected-before-sending", problems });
          return;
        }
        dispatch({
          kind: "administrator-status",
          status: { kind: "submitting" },
        });
        createAdministrator.start();
      },
      onShowLogin,
    },
  };
}

function stateOf(status: InstallationStatus, forms: Forms): SetupState {
  switch (status.step) {
    case "unclaimed":
      return { step: "code", code: forms.code };
    case "claimed-by-other":
      return { step: "in-progress" };
    case "claimed-by-you":
      return { step: "database", database: forms.database };
    case "database-configured":
      return { step: "migration", migration: { status: forms.migration } };
    case "migrated":
      return { step: "administrator", administrator: forms.administrator };
    case "installed":
      return { step: "done" };
  }
}

function initialForms(status: InstallationStatus): Forms {
  return {
    code: { code: "", codeProblem: "none", status: { kind: "idle" } },
    database: {
      values: suggestedValues(status.suggestedDatabase, ""),
      problems: NO_DATABASE_PROBLEMS,
      status: { kind: "idle" },
    },
    migration: { kind: "idle" },
    administrator: {
      values: {
        email: "",
        displayName: "",
        password: "",
        passwordConfirmation: "",
      },
      problems: NO_ADMINISTRATOR_PROBLEMS,
      status: { kind: "idle" },
    },
  };
}

/**
 * The database fields as a development release suggests them. The
 * password is never suggested, so the one typed so far stays.
 */
function suggestedValues(
  suggestion: SuggestedDatabase | null,
  password: string,
): DatabaseState["values"] {
  return {
    host: suggestion?.host ?? "",
    port: suggestion === null ? DEFAULT_PORT : String(suggestion.port),
    name: suggestion?.name ?? "",
    user: suggestion?.user ?? "",
    password,
  };
}

function reduce(forms: Forms, action: Action): Forms {
  switch (action.kind) {
    case "code-changed":
      return {
        ...forms,
        code: { ...forms.code, code: action.code, codeProblem: "none" },
      };
    case "code-missing":
      return {
        ...forms,
        code: {
          ...forms.code,
          codeProblem: "missing",
          status: { kind: "idle" },
        },
      };
    case "code-status":
      return { ...forms, code: { ...forms.code, status: action.status } };
    case "claimed":
      return {
        ...forms,
        code: { code: "", codeProblem: "none", status: { kind: "idle" } },
        database: {
          ...forms.database,
          values: suggestedValues(
            action.status.suggestedDatabase,
            forms.database.values.password,
          ),
        },
      };
    case "database-changed":
      return {
        ...forms,
        database: {
          ...forms.database,
          values: { ...forms.database.values, [action.field]: action.value },
          problems:
            action.field === "password"
              ? forms.database.problems
              : { ...forms.database.problems, [action.field]: "none" },
        },
      };
    case "database-rejected-before-sending":
      return {
        ...forms,
        database: {
          ...forms.database,
          problems: action.problems,
          status: { kind: "idle" },
        },
      };
    case "database-status":
      return {
        ...forms,
        database: { ...forms.database, status: action.status },
      };
    case "migration-status":
      return { ...forms, migration: action.status };
    case "administrator-changed":
      return {
        ...forms,
        administrator: {
          ...forms.administrator,
          values: {
            ...forms.administrator.values,
            [action.field]: action.value,
          },
          problems: { ...forms.administrator.problems, [action.field]: "none" },
        },
      };
    case "administrator-rejected-before-sending":
      return {
        ...forms,
        administrator: {
          ...forms.administrator,
          problems: action.problems,
          status: { kind: "idle" },
        },
      };
    case "administrator-status":
      return {
        ...forms,
        administrator: { ...forms.administrator, status: action.status },
      };
    case "claim-lost":
      return {
        ...forms,
        code: { ...forms.code, status: { kind: "claim-lost" } },
      };
  }
}

function databaseProblems(
  values: DatabaseState["values"],
): DatabaseState["problems"] {
  const port = values.port.trim();
  const portNumber = /^\d{1,5}$/.test(port) ? Number.parseInt(port, 10) : 0;
  return {
    host: values.host.trim() === "" ? "missing" : "none",
    port: portNumber >= 1 && portNumber <= MAXIMUM_PORT ? "none" : "invalid",
    name: values.name.trim() === "" ? "missing" : "none",
    user: values.user.trim() === "" ? "missing" : "none",
  };
}

function administratorProblems(
  values: AdministratorState["values"],
): AdministratorState["problems"] {
  const email = values.email.trim();
  const displayName = values.displayName.trim();
  const passwordLength = characters(values.password);
  return {
    email:
      email === ""
        ? "missing"
        : /^[^\s@]+@[^\s@]+$/.test(email)
          ? "none"
          : "invalid",
    displayName:
      displayName === ""
        ? "missing"
        : characters(displayName) > MAXIMUM_DISPLAY_NAME_LENGTH
          ? "too-long"
          : "none",
    password:
      passwordLength < MINIMUM_PASSWORD_LENGTH
        ? "too-short"
        : passwordLength > MAXIMUM_PASSWORD_LENGTH
          ? "too-long"
          : "none",
    passwordConfirmation:
      values.passwordConfirmation === values.password ? "none" : "mismatch",
  };
}

/**
 * The length in Unicode code points, as the server counts it.
 */
function characters(text: string): number {
  return [...text].length;
}

function hasNoProblem(problems: Readonly<Record<string, string>>): boolean {
  return Object.values(problems).every((problem) => problem === "none");
}
