import type { Birthday } from "../model/birthdays";

/**
 * The Birthdays operations of the API, which the data access layer
 * implements.
 */
export type BirthdaysGateway = {
  birthdays(from: string, to: string): Promise<readonly Birthday[]>;
};
