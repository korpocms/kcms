import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createAccessAssembly } from "../internal/assembly/access-assembly";
import type { LoginOutcome, Session } from "../model/session";
import type { AccessSession, LoginResult } from "./access-session";

/**
 * The Access feature for the rest of the frontend: the current session,
 * login, and logout (ADR 030). A plain object; app/composition creates it
 * and passes it to the feature's screens through AccessFacadeProvider.
 */
export type AccessFacade = {
  /** The current session; its user is null without a valid session. */
  session(): Promise<AccessSession>;
  /** Logs in with an e-mail address and a password. */
  login(email: string, password: string): Promise<LoginResult>;
  /** Ends the current session. It succeeds without a session as well. */
  logout(): Promise<void>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createAccessFacade(rpc: RpcClient): AccessFacade {
  const assembly = createAccessAssembly(rpc);
  return {
    async session() {
      return externalSession(await assembly.accessService().session());
    },
    async login(email, password) {
      return externalLoginResult(
        await assembly.accessService().login(email, password),
      );
    },
    logout() {
      return assembly.accessService().logout();
    },
  };
}

function externalSession(session: Session): AccessSession {
  return {
    user:
      session.user === null
        ? null
        : {
            displayName: session.user.displayName,
            email: session.user.email,
          },
    permissions: session.permissions,
  };
}

function externalLoginResult(outcome: LoginOutcome): LoginResult {
  switch (outcome.kind) {
    case "signed-in":
      return { kind: "signed-in", session: externalSession(outcome.session) };
    case "invalid-credentials":
      return { kind: "invalid-credentials" };
    case "throttled":
      return {
        kind: "throttled",
        retryAfterSeconds: outcome.retryAfterSeconds,
      };
  }
}
