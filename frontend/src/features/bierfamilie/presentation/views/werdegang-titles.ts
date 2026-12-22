import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { bierfamilieMessages } from "../messages/bierfamilie-messages";

/**
 * The titles of the Bierfamilie entries in the Werdegang of the profile
 * page, in the language of the UI.
 */
export function useWerdegangTitles(): {
  leibfux: (leibbursch: string) => string;
  leibbursch: (leibfux: string) => string;
} {
  return useMessages(bierfamilieMessages).werdegang;
}
