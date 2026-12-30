import { defineCatalog } from "../../../../core/i18n/public-api/catalog";
import { searchLabels } from "../../../../core/i18n/public-api/search-labels";

/**
 * The texts of the Organizations feature's screens (PRD 015).
 */
export const organizationsMessages = defineCatalog({
  "de-DE": {
    search: searchLabels["de-DE"],
    directory: {
      title: "Korporationsverzeichnis",
      description:
        "Die aktiven und vertagten Verbindungen, Ortszirkel und Ortskartelle, nach Städten.",
      label: "Korporationen",
      search: "Korporationen durchsuchen",
      searchExample: "Name, Kürzel, Typ oder Stadt, z. B. KStV Bonn",
      loading: "Korporationen werden geladen …",
      loadFailed: "Die Korporationen konnten nicht geladen werden.",
      emptyTitle: "Noch keine Korporationen",
      emptyMessage:
        "Sobald Korporationen angelegt oder importiert sind, stehen sie hier.",
      noMatch: "Keine Korporation passt zur Suche.",
      count: (count: number) =>
        count === 1 ? "1 Korporation" : `${count} Korporationen`,
      number: (umbrella: string, number: string) =>
        `${umbrella} · Nr. ${number}`,
      suspended: "vertagt",
      noColours: "Keine Farben",
    },
  },
});
