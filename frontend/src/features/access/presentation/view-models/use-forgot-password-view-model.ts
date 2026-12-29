import { useReducer } from "react";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import type {
  AccessFacade,
  PasswordResetRequestResult,
} from "../../domain/public-api/access-facade";
import type {
  ForgotPasswordState,
  ForgotPasswordStatus,
} from "../views/forgot-password-view";

type Action =
  | { readonly kind: "email-changed"; readonly email: string }
  | { readonly kind: "rejected-before-sending" }
  | { readonly kind: "status-changed"; readonly status: ForgotPasswordStatus }
  | { readonly kind: "requested" };

const INITIAL_STATE: ForgotPasswordState = {
  kind: "form",
  email: "",
  emailProblem: "none",
  status: { kind: "idle" },
};

/**
 * The state and actions of the form "Passwort vergessen". It checks that
 * the address is filled before sending; the server decides everything
 * else. After a request it shows the same answer, whether or not the
 * address belongs to an account.
 */
export function useForgotPasswordViewModel(facade: AccessFacade): {
  readonly state: ForgotPasswordState;
  readonly onEmailChange: (email: string) => void;
  readonly onSubmit: () => void;
} {
  const [state, dispatch] = useReducer(reduce, INITIAL_STATE);
  const request = useChange({
    run: (email: string) => facade.requestPasswordReset(email),
    onOutcome: (result) => dispatch(actionAfter(result)),
  });

  return {
    state,
    onEmailChange: (email) => dispatch({ kind: "email-changed", email }),
    onSubmit: () => {
      if (request.isRunning || state.kind !== "form") {
        return;
      }
      if (state.email.trim() === "") {
        dispatch({ kind: "rejected-before-sending" });
        return;
      }
      dispatch({ kind: "status-changed", status: { kind: "submitting" } });
      request.start(state.email);
    },
  };
}

function reduce(
  state: ForgotPasswordState,
  action: Action,
): ForgotPasswordState {
  if (state.kind === "requested") {
    return state;
  }
  switch (action.kind) {
    case "email-changed":
      return { ...state, email: action.email, emailProblem: "none" };
    case "rejected-before-sending":
      return { ...state, emailProblem: "missing", status: { kind: "idle" } };
    case "status-changed":
      return { ...state, status: action.status };
    case "requested":
      return { kind: "requested" };
  }
}

function actionAfter(
  result: ReportedOutcome<PasswordResetRequestResult>,
): Action {
  switch (result.kind) {
    case "requested":
      return { kind: "requested" };
    case "unavailable":
      return { kind: "status-changed", status: { kind: "unavailable" } };
    case "throttled":
      return {
        kind: "status-changed",
        status: {
          kind: "throttled",
          retryAfterSeconds: result.retryAfterSeconds,
        },
      };
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return { kind: "status-changed", status: { kind: "failed" } };
  }
}
