import type { LegacyRpcClient } from "../../../../core/network/public-api/legacy-clients";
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
   * only the milestones unless kind is all.
   */
  birthdays(
    from: string,
    to: string,
    kind?: BirthdayKind,
  ): Promise<readonly BirthdayView[]>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createBirthdaysFacade(rpc: LegacyRpcClient): BirthdaysFacade {
  const assembly = createBirthdaysAssembly(rpc);
  return {
    birthdays: (from, to, kind = "milestones") =>
      assembly.gateway().birthdays(from, to, kind),
  };
}
