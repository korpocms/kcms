import { defineCatalog } from "../../../core/i18n/public-api/catalog";

/**
 * The texts the app adds to profile pages from other features.
 */
export const profileMessages = defineCatalog({
  "de-DE": {
    charges: "Chargen",
    offices: "Ämter",
    bierfamilie: "Bierfamilie",
    charge: "Charge",
    office: "Amt",
    badge: (position: string, semester: string): string =>
      `${position} ${semester}`,
    position: (name: string, abbreviation: string | null): string =>
      abbreviation === null ? name : `${name} (${abbreviation})`,
    summerSemester: (year: number): string => `SS ${year}`,
    winterSemester: (year: number): string =>
      `WS ${year}/${String((year + 1) % 100).padStart(2, "0")}`,
  },
});
