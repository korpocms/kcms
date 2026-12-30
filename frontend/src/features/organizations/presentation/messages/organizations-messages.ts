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
    page: {
      loading: "Korporation wird geladen …",
      loadFailed: "Die Korporation konnte nicht geladen werden.",
      unknownTitle: "Korporation nicht gefunden",
      unknownMessage:
        "Diese Korporation gibt es nicht im Verzeichnis. Vielleicht wurde ihre Adresse geändert.",
      /** The type before the name, as in "KStV Askania-Burgundia". */
      title: (type: string, name: string) => `${type} ${name}`,
      /** Kürzel and city below the title, as in "Ask-Bg · Bonn". */
      subtitle: (abbreviation: string, city: string) =>
        `${abbreviation} · ${city}`,
      /** A linked organization with its city, as in "KStV Rheno-Palatia · Köln". */
      link: (title: string, city: string) => `${title} · ${city}`,
      general: "Allgemeines",
      abbreviation: "Kürzel",
      type: "Typ",
      umbrella: "Dachverband",
      number: (umbrella: string, number: string) =>
        `${umbrella} · Nr. ${number}`,
      city: "Ort",
      status: "Status",
      founded: "Gründung",
      website: "Website",
      statuses: {
        active: "aktiv",
        suspended: "vertagt",
        dissolved: "aufgelöst",
        merged: "fusioniert",
      },
      colours: "Farben",
      colourText: "Bezeichnung",
      noColours: "Keine Farben",
      contact: "Kontakt",
      addressExtra: "Zusatz",
      street: "Straße",
      place: "PLZ Ort",
      phone: "Telefon",
      email: "E-Mail",
      history: "Geschichte",
      mother: "Mutterverbindung",
      mergedInto: "fusioniert in",
      daughters: "Töchter",
      mergedFrom: "aufgenommen durch Fusion",
      mottoAndSongs: "Wahlspruch und Lieder",
      motto: "Wahlspruch",
      colourVerse: "Farbenstrophe",
      anthem: "Bundeslied",
      foxVerse: "Fuchsenstrophe",
    },
  },
});
