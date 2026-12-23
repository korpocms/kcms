/**
 * A keyword or value as compared: lowercase, accents removed, ß as ss,
 * so that "Geändert-Von" and "geandert-von" are the same keyword.
 */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ß/g, "ss");
}
