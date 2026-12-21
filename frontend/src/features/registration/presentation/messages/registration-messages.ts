import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Registration feature's screens.
 */
export const registrationMessages = defineCatalog({
  "de-DE": {
    form: {
      title: "Registrieren",
      description:
        "Beantrage einen Zugang. Nach der Prüfung bekommst du ein Benutzerkonto.",
      email: "E-Mail-Adresse",
      firstName: "Vorname",
      lastName: "Nachname",
      birthday: "Geburtstag",
      honeypot: "Website",
      submit: "Antrag senden",
      missing: "Bitte fülle dieses Feld aus.",
      invalid:
        "Bitte prüfe deine Angaben: Die E-Mail-Adresse, ein Name oder der Geburtstag stimmt nicht.",
      failed:
        "Das Senden hat gerade nicht geklappt. Bitte versuche es später erneut.",
      toLogin: "Zurück zur Anmeldung",
      sentTitle: "Antrag gesendet",
      sentMessage:
        "Danke! Sobald dein Antrag geprüft ist, wird dein Zugang eingerichtet.",
    },
    requests: {
      list: "Anträge",
      empty: "Keine offenen Anträge.",
      emptyArchived: "Keine archivierten Anträge.",
      show: "Anzeigen",
      showOpen: "Offen",
      showArchived: "Archiviert",
      archivedOn: (date: string): string => `Archiviert am ${date}`,
      loading: "Wird geladen …",
      loadFailed: "Die Anträge konnten nicht geladen werden.",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage: "Wähle links einen Antrag.",
      submittedOn: (date: string): string => `Gestellt am ${date}`,
      birthday: (date: string): string => `Geburtstag: ${date}`,
      create: "Anlegen",
      archive: "Archivieren",
      saved: "Erledigt.",
      emailTaken:
        "Das geht nicht: Es gibt schon einen Benutzer mit dieser E-Mail-Adresse.",
      member: "Mitglied",
      newMember: "Neues Mitglied anlegen",
      memberHasAccount: "Dieses Mitglied hat schon ein Konto.",
      notPermitted:
        "Dir fehlt ein Recht, um Benutzer anzulegen oder Mitglieder anzulegen bzw. zu verknüpfen.",
      refused: "Das ging nicht: Den Antrag gibt es nicht mehr.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
    },
  },
});
