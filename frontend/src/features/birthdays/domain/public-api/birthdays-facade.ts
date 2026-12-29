import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createBirthdaysAssembly } from "../internal/assembly/birthdays-assembly";
import type { BirthdayKind } from "../model/birthdays";

export type { BirthdayKind };

/**
 * A member turns age on a day of the form YYYY-MM-DD.
 */
export type BirthdayView = {
  readonly memberId: string;
  readonly name: string;
  readonly date: string;
  readonly age: number;
};

/**
 * The Birthdays feature for the rest of the frontend: the birthdays of
 * the members, all or only the milestones, every tenth from 30 to 50,
 * every fifth from 50 to 80, and every one from 80 on. A plain object; app/composition
 * creates it and passes it on through BirthdaysFacadeProvider.
 */
export type BirthdaysFacade = {
  /**
   * The birthdays from from to before to, each YYYY-MM-DD, oldest first;
   * only the milestones or, if kind is all, every one.
   */
  birthdays(
    from: string,
    to: string,
    kind: BirthdayKind,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly BirthdayView[]>>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createBirthdaysFacade(rpc: RpcClient): BirthdaysFacade {
  const assembly = createBirthdaysAssembly(rpc);
  return {
    birthdays: (from, to, kind, signal) =>
      assembly.gateway().birthdays(from, to, kind, signal),
  };
}
