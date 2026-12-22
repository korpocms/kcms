import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AccessFacade } from "../../domain/public-api/access-facade";
import type {
  PasswordLinkState,
  PasswordLinkStatus,
  PasswordRule,
} from "../views/password-link-view";
import { SESSION_QUERY_KEY } from "./session-query";

/** The length rule of ADR 030, counted in characters as the server does. */
const MIN_LENGTH = 12;
const MAX_LENGTH = 128;

const LINK_QUERY_KEY = ["access", "password-link"] as const;

/**
 * The state and actions of the page a password link leads to. It checks
 * the link once without using it up, checks the length rule while the
 * password is typed, and leaves the rest to the server. After the
 * password is set, the new session replaces every answer loaded before,
 * which may have belonged to another user of this browser, and
 * onSignedIn is called.
 */
export function usePasswordLinkViewModel(
  facade: AccessFacade,
  token: string,
  onSignedIn: () => void,
): {
  readonly state: PasswordLinkState;
  readonly onPasswordChange: (password: string) => void;
  readonly onRevealChange: (reveal: boolean) => void;
  readonly onSubmit: () => void;
} {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState<"hidden" | "shown">("hidden");
  const [status, setStatus] = useState<PasswordLinkStatus>({ kind: "idle" });
  const check = useQuery({
    queryKey: [...LINK_QUERY_KEY, token],
    queryFn: () => facade.inspectPasswordLink(token),
    enabled: token !== "",
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  });
  const save = useMutation({
    mutationFn: (newPassword: string) =>
      facade.setPasswordWithLink(token, newPassword),
    onMutate: () => setStatus({ kind: "submitting" }),
    onSuccess: (result) => {
      if (result.kind === "signed-in") {
        queryClient.removeQueries({
          predicate: (query) => query.queryKey[1] !== LINK_QUERY_KEY[1],
        });
        queryClient.setQueryData(SESSION_QUERY_KEY, result.session);
        onSignedIn();
        return;
      }
      if (result.kind === "invalid-link") {
        // Used or replaced meanwhile: the page shows that it is invalid.
        queryClient.setQueryData([...LINK_QUERY_KEY, token], {
          kind: "invalid",
        });
        return;
      }
      setStatus({ kind: "rejected" });
    },
    onError: () => setStatus({ kind: "failed" }),
  });
  const rule = ruleOf(password);

  const state: PasswordLinkState =
    token === "" || check.data?.kind === "invalid"
      ? { kind: "invalid" }
      : check.isError
        ? { kind: "load-failed" }
        : check.data === undefined
          ? { kind: "checking" }
          : {
              kind: "valid",
              linkKind: check.data.linkKind,
              displayName: check.data.displayName,
              email: check.data.email,
              password,
              reveal,
              rule,
              status,
            };

  return {
    state,
    onPasswordChange: (value) => {
      setPassword(value);
      setStatus({ kind: "idle" });
    },
    onRevealChange: (shown) => setReveal(shown ? "shown" : "hidden"),
    onSubmit: () => {
      if (save.isPending || state.kind !== "valid") {
        return;
      }
      switch (rule.kind) {
        case "missing":
          setStatus({ kind: "too-short" });
          return;
        case "too-long":
          setStatus({ kind: "too-long" });
          return;
        case "met":
          save.mutate(password);
      }
    },
  };
}

function ruleOf(password: string): PasswordRule {
  const length = [...password].length;
  if (length < MIN_LENGTH) {
    return { kind: "missing", characters: MIN_LENGTH - length };
  }
  return length > MAX_LENGTH ? { kind: "too-long" } : { kind: "met" };
}
