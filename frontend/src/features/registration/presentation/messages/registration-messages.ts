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
      emailHint: "Damit meldest du dich später an.",
      firstName: "Vorname",
      lastName: "Nachname",
      birthday: "Geburtstag",
      birthdayHint: "Hilft, deinen Antrag einem Mitglied zuzuordnen.",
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
      title: "Registrierungsanträge",
      lead: "Prüfe neue Anträge und lege daraus ein Benutzerkonto an oder archiviere sie.",
      list: "Anträge",
      empty: "Keine offenen Anträge",
      emptyMessage:
        "Neue Anträge aus dem Registrierungsformular erscheinen hier.",
      emptyArchived: "Keine archivierten Anträge",
      emptyArchivedMessage: "Archivierte Anträge erscheinen hier.",
      show: "Anzeigen",
      showOpen: "Offen",
      showArchived: "Archiviert",
      statusOpen: "Offen",
      statusArchived: "Archiviert",
      archivedOn: (date: string): string => `Archiviert am ${date}`,
      loading: "Wird geladen …",
      loadFailed: "Die Anträge konnten nicht geladen werden.",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage: "Wähle links einen Antrag.",
      submittedOn: (date: string): string => `Gestellt am ${date}`,
      details: "Angaben",
      email: "E-Mail-Adresse",
      birthday: "Geburtstag",
      submittedAt: "Gestellt am",
      archivedAt: "Archiviert am",
      decisionTitle: "Entscheiden",
      decisionDescription:
        "Lege ein Benutzerkonto an und verknüpfe es mit einem neuen oder bestehenden Mitglied.",
      create: "Konto anlegen",
      archive: "Archivieren",
      restore: "Wiederherstellen",
      cancel: "Abbrechen",
      archiveConfirmTitle: "Antrag archivieren?",
      archiveConfirmDescription: (name: string): string =>
        `Der Antrag von ${name} wird archiviert. Daraus kann erst wieder ein Konto angelegt werden, wenn er wiederhergestellt ist.`,
      created: "Konto angelegt.",
      archived: "Antrag archiviert.",
      restored: "Antrag wiederhergestellt.",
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
