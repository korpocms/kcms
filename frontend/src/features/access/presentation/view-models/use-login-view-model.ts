import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useReducer } from "react";
import type { AccessFacade } from "../../domain/public-api/access-facade";
import type { LoginResult } from "../../domain/public-api/access-session";
import type { LoginState, LoginStatus } from "../views/login-view";
import { SESSION_QUERY_KEY } from "./session-query";

type Action =
  | { readonly kind: "email-changed"; readonly email: string }
  | { readonly kind: "password-changed"; readonly password: string }
  | { readonly kind: "rejected-before-sending" }
  | { readonly kind: "status-changed"; readonly status: LoginStatus };

const INITIAL_STATE: LoginState = {
  email: "",
  password: "",
  emailProblem: "none",
  passwordProblem: "none",
  status: { kind: "idle" },
};

/**
 * The state and actions of the login screen. It checks that both fields
 * are filled before sending; the server decides everything else. After a
 * successful login it stores the new session in the query cache and calls
 * onSignedIn.
 */
export function useLoginViewModel(
  facade: AccessFacade,
  onSignedIn: () => void,
): {
  readonly state: LoginState;
  readonly onEmailChange: (email: string) => void;
  readonly onPasswordChange: (password: string) => void;
  readonly onSubmit: () => void;
} {
  const [state, dispatch] = useReducer(reduce, INITIAL_STATE);
  const queryClient = useQueryClient();
  const login = useMutation({
    mutationFn: (credentials: {
      readonly email: string;
      readonly password: string;
    }) => facade.login(credentials.email, credentials.password),
    onMutate: () => {
      dispatch({ kind: "status-changed", status: { kind: "submitting" } });
    },
    onSuccess: (result) => {
      if (result.kind === "signed-in") {
        queryClient.setQueryData(SESSION_QUERY_KEY, result.session);
        onSignedIn();
      }
      dispatch({ kind: "status-changed", status: statusAfter(result) });
    },
    onError: () => {
      dispatch({ kind: "status-changed", status: { kind: "failed" } });
    },
  });

  return {
    state,
    onEmailChange: (email) => dispatch({ kind: "email-changed", email }),
    onPasswordChange: (password) =>
      dispatch({ kind: "password-changed", password }),
    onSubmit: () => {
      if (login.isPending) {
        return;
      }
      if (state.email.trim() === "" || state.password === "") {
        dispatch({ kind: "rejected-before-sending" });
        return;
      }
      login.mutate({ email: state.email, password: state.password });
    },
  };
}

function reduce(state: LoginState, action: Action): LoginState {
  switch (action.kind) {
    case "email-changed":
      return { ...state, email: action.email, emailProblem: "none" };
    case "password-changed":
      return { ...state, password: action.password, passwordProblem: "none" };
    case "rejected-before-sending":
      return {
        ...state,
        emailProblem: state.email.trim() === "" ? "missing" : "none",
        passwordProblem: state.password === "" ? "missing" : "none",
        status: { kind: "idle" },
      };
    case "status-changed":
      return { ...state, status: action.status };
  }
}

function statusAfter(result: LoginResult): LoginStatus {
  switch (result.kind) {
    case "signed-in":
      return { kind: "idle" };
    case "invalid-credentials":
      return { kind: "invalid-credentials" };
    case "throttled":
      return {
        kind: "throttled",
        retryAfterSeconds: result.retryAfterSeconds,
      };
  }
}
