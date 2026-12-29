import type { websiteMessages } from "../messages/website-messages";

/** Why a page cannot have an address. */
export type SlugError = "none" | "invalid" | "taken" | "reserved";

/** What is wrong with the address of a page, or undefined. */
export function slugErrorText(
  error: SlugError,
  messages: (typeof websiteMessages)["de-DE"],
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "invalid":
      return messages.create.slugInvalid;
    case "taken":
      return messages.create.slugTaken;
    case "reserved":
      return messages.create.slugReserved;
  }
}
