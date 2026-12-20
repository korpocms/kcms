import { type Locale, useLocale } from "./locale";

/**
 * The messages of a unit in every locale. T is the shape of the messages,
 * such as { readonly title: string }, so a message missing in a locale is
 * a type error.
 */
export type Catalog<T> = { readonly [L in Locale]: T };

/**
 * Declares a message catalogue. It only checks the catalogue's type, so
 * catalogues read the same everywhere.
 */
export function defineCatalog<T>(catalog: Catalog<T>): Catalog<T> {
  return catalog;
}

/**
 * The messages of the catalogue in the locale of the UI.
 */
export function useMessages<T>(catalog: Catalog<T>): T {
  return catalog[useLocale()];
}
