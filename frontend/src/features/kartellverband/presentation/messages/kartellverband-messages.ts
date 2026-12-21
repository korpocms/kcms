import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Kartellverband feature's profile section.
 */
export const kartellverbandMessages = defineCatalog({
  "de-DE": {
    section: {
      title: "Kartellverband",
      kvNumber: "KV-Nummer",
      notGiven: "Nicht angegeben",
      kvIntern: "Profil im KV-Intern",
      edit: "Bearbeiten",
      loading: "Wird geladen …",
      loadFailed: "Die KV-Daten konnten nicht geladen werden.",
    },
    dialog: {
      title: "Kartellverband bearbeiten",
      hint: "Ein Großbuchstabe und eine Zahl mit 1 bis 4 Ziffern, zum Beispiel A123. Leer lassen, um sie zu entfernen.",
      malformed: "Die KV-Nummer hat nicht die erwartete Form.",
      taken: "Diese KV-Nummer hat schon ein anderes Mitglied.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      cancel: "Abbrechen",
    },
    saved: "Die KV-Daten sind gespeichert.",
  },
});
