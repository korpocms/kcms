import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Notfallkontakte feature's profile section.
 */
export const notfallkontakteMessages = defineCatalog({
  "de-DE": {
    section: {
      title: "Notfallkontakte",
      empty: "Keine Notfallkontakte angegeben.",
      phone: "Telefon",
      email: "E-Mail",
      comment: "Bemerkung",
      edit: "Bearbeiten",
      loading: "Wird geladen …",
      loadFailed: "Die Notfallkontakte konnten nicht geladen werden.",
    },
    dialog: {
      title: "Notfallkontakte bearbeiten",
      description:
        "Wen sollen wir verständigen, wenn etwas passiert? Nur der Name ist Pflicht.",
      contact: (position: number): string => `Notfallkontakt ${position}`,
      name: "Name",
      phone: "Telefon",
      email: "E-Mail",
      comment: "Bemerkung",
      remove: "Entfernen",
      add: "Notfallkontakt hinzufügen",
      nameMissing: "Bitte gib einen Namen an.",
      nameNotice: "Jeder Notfallkontakt braucht einen Namen.",
      tooLong:
        "Ein Eintrag ist zu lang: Der Name darf höchstens 200 Zeichen haben, die Telefonnummer 50, die E-Mail-Adresse 254 und die Bemerkung 500.",
      emailMalformed: "Eine E-Mail-Adresse ist nicht gültig. Bitte prüfe sie.",
      unknownContact:
        "Die Notfallkontakte wurden inzwischen geändert. Bitte schließe das Fenster und öffne es erneut.",
      unknownMember: "Dieses Mitglied gibt es nicht mehr.",
      tooManyContacts: "Es sind höchstens 20 Notfallkontakte möglich.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      cancel: "Abbrechen",
    },
    saved: "Die Notfallkontakte sind gespeichert.",
  },
});
