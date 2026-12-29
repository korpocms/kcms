import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of what belongs to the whole public site: the navigation, the
 * settings, the address of a page, and what search engines get.
 */
export const siteMessages = defineCatalog({
  "de-DE": {
    back: "Seiten",
    save: "Speichern",
    saved: "Gespeichert.",
    saveFailed: "Das Speichern hat nicht geklappt. Versuch es noch einmal.",
    leave: {
      title: "Seite verlassen?",
      description:
        "Deine Änderungen sind noch nicht gespeichert und gehen verloren.",
      confirm: "Verlassen",
      stay: "Bleiben",
    },
    navigation: {
      title: "Navigation",
      description:
        "Die Einträge im Kopf jeder öffentlichen Seite. Besucher sehen Änderungen sofort nach dem Speichern.",
      loading: "Die Navigation wird geladen …",
      failed: "Die Navigation konnte nicht geladen werden.",
      entries: "Einträge",
      empty: "Die Navigation hat noch keine Einträge.",
      add: "Eintrag hinzufügen",
      external: "Externe Adresse",
      entry: (label: string, position: number): string =>
        label === "" ? `Eintrag ${position}` : `${position}. ${label}`,
      label: "Text",
      labelInvalid: "Gib einen Text mit höchstens 100 Zeichen ein.",
      url: "Adresse",
      urlInvalid:
        "Gib eine vollständige Adresse ein, die mit https:// beginnt.",
      page: (title: string, address: string): string =>
        `Führt zur Seite „${title}“ (${address}).`,
      draft: (title: string): string =>
        `Führt zur Seite „${title}“. Besucher sehen den Eintrag erst, wenn sie veröffentlicht ist.`,
      missing: "Die Seite gibt es nicht mehr. Entferne den Eintrag.",
      moveUp: (entry: string): string => `${entry} nach oben`,
      moveDown: (entry: string): string => `${entry} nach unten`,
      remove: (entry: string): string => `${entry} entfernen`,
      rejected:
        "Die Navigation wurde nicht gespeichert. Prüfe die markierten Stellen.",
    },
    settings: {
      title: "Einstellungen der Website",
      loading: "Die Einstellungen werden geladen …",
      failed: "Die Einstellungen konnten nicht geladen werden.",
      homepage: "Startseite",
      homepageDescription:
        "Diese Seite sehen Besucher zuerst. Zur Wahl stehen veröffentlichte Seiten.",
      homepageNone: "Noch keine gewählt",
      homepageNoPages: "Veröffentliche zuerst eine Seite.",
      homepageNotPublished:
        "Die gewählte Seite ist nicht mehr veröffentlicht. Wähle eine andere.",
      contact: "Kontaktformular",
      contactDescription:
        "Hierhin gehen die Nachrichten, die Besucher über das Kontaktformular schicken.",
      contactEmail: "E-Mail-Adresse",
      contactEmailInvalid: "Das ist keine gültige E-Mail-Adresse.",
    },
    address: {
      section: "Adresse",
      path: "Pfad",
      change: "Ändern",
      title: "Adresse ändern",
      published: (address: string): string =>
        `Die alte Adresse ${address} funktioniert danach nicht mehr. Links, Lesezeichen und Suchtreffer führen dort ins Leere.`,
      failed:
        "Die Adresse konnte nicht geändert werden. Versuch es noch einmal.",
      gone: "Diese Seite gibt es nicht mehr.",
      submit: "Ändern",
      cancel: "Abbrechen",
    },
    seo: {
      title: "Suche und Teilen",
      searchTitle: "Titel in Suchmaschinen",
      searchTitleHint: "Ohne Angabe der Titel der Seite.",
      description: "Beschreibung in Suchmaschinen",
      socialTitle: "Titel beim Teilen",
      socialDescription: "Beschreibung beim Teilen",
      socialImage: "Bild beim Teilen",
      socialHint: "Ohne Angabe wie in Suchmaschinen.",
      isIndexed: "In Suchmaschinen anzeigen",
    },
  },
});
