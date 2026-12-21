import { defineCatalog } from "../../../core/i18n/public-api/catalog";

/**
 * The texts of the app's own pages.
 */
export const appMessages = defineCatalog({
  "de-DE": {
    shell: {
      productName: "KCMS",
      navigationLabel: "Bereiche",
      signOut: "Abmelden",
    },
    navigation: {
      home: "Übersicht",
    },
    home: {
      title: (displayName: string): string => `Willkommen, ${displayName}`,
      message: "Hier erscheinen bald die Bereiche deiner Verbindung.",
    },
    failed: {
      title: "Das hat nicht geklappt",
      message:
        "Die Anwendung ist gerade nicht erreichbar. Bitte versuche es in einem Moment erneut.",
      retry: "Erneut versuchen",
    },
    notFound: {
      title: "Seite nicht gefunden",
      message: "Die Adresse ist veraltet oder falsch geschrieben.",
      home: "Zur Übersicht",
    },
  },
});
