import { createContext, useContext } from "react";

/**
 * A language of the UI with its region, as a BCP 47 tag. Adding a locale
 * makes every catalogue a type error until it is translated.
 */
export type Locale = "de-DE";

/**
 * The locale of the UI while it is German only.
 */
export const defaultLocale: Locale = "de-DE";

const LocaleContext = createContext<Locale>(defaultLocale);

/**
 * The locale of the UI. It is the default locale until a provider chooses
 * another one.
 */
export function useLocale(): Locale {
  return useContext(LocaleContext);
}
