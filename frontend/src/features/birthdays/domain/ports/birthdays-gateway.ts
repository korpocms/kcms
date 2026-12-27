import type { Birthday, BirthdayKind } from "../model/birthdays";

/**
 * The Birthdays operations of the API, which the data access layer
 * implements.
 */
export type BirthdaysGateway = {
  birthdays(
    from: string,
    to: string,
    kind: BirthdayKind,
  ): Promise<readonly Birthday[]>;
};
