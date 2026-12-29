import { useState } from "react";
import { defineRead } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { AccessFacade } from "../../domain/public-api/access-facade";
import type {
  PasswordLinkState,
  PasswordLinkStatus,
  PasswordRule,
} from "../views/password-link-view";
import { sessionRead } from "./session-query";

/** The length rule of ADR 030, counted in characters as the server does. */
const MIN_LENGTH = 12;
const MAX_LENGTH = 128;

const LINK_KEY = ["access", "password-link"] as const;

const linkRead = (facade: AccessFacade, token: string) =>
  defineRead({
    key: [...LINK_KEY, token],
    run: (signal) => facade.inspectPasswordLink(token, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });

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
  const cache = useReadCache();
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState<"hidden" | "shown">("hidden");
  const [status, setStatus] = useState<PasswordLinkStatus>({ kind: "idle" });
  const check = useRead(token === "" ? null : linkRead(facade, token));
  const save = useChange({
    // Takes no input, as the cache would keep the password with it.
    run: () => facade.setPasswordWithLink(token, password),
    onOutcome: (result) => {
      switch (result.kind) {
        case "signed-in":
          cache.clear(LINK_KEY);
          cache.set(sessionRead(facade), result.session);
          onSignedIn();
          return;
        case "invalid-link":
          // Used or replaced meanwhile: the page shows that it is invalid.
          cache.set(linkRead(facade, token), { kind: "invalid" });
          return;
        case "password-rejected":
          setStatus({ kind: "rejected" });
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setStatus({ kind: "failed" });
          return;
        default:
          result satisfies never;
      }
    },
  });
  const rule = ruleOf(password);

  const state = ((): PasswordLinkState => {
    switch (check.kind) {
      // The address had no token.
      case "idle":
        return { kind: "invalid" };
      case "loading":
        return { kind: "checking" };
      case "failed":
        return { kind: "load-failed" };
      case "loaded":
        return check.data.kind === "invalid"
          ? { kind: "invalid" }
          : { ...check.data, password, reveal, rule, status };
    }
  })();

  return {
    state,
    onPasswordChange: (value) => {
      setPassword(value);
      setStatus({ kind: "idle" });
    },
    onRevealChange: (shown) => setReveal(shown ? "shown" : "hidden"),
    onSubmit: () => {
      if (save.isRunning || state.kind !== "valid") {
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
          setStatus({ kind: "submitting" });
          save.start();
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
