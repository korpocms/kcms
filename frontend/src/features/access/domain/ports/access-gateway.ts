import type { LoginOutcome, Session } from "../model/session";

/**
 * The session operations of the API, which the data access layer
 * implements.
 */
export type AccessGateway = {
  session(): Promise<Session>;
  login(email: string, password: string): Promise<LoginOutcome>;
  logout(): Promise<void>;
};
