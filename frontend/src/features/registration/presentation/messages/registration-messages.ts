import { defineCatalog } from "../../../../core/i18n/public-api/catalog";
import { searchLabels } from "../../../../core/i18n/public-api/search-labels";

/**
 * The texts of the Registration feature's screens.
 */
export const registrationMessages = defineCatalog({
  "de-DE": {
    search: searchLabels["de-DE"],
    form: {
      title: "Registrieren",
      description:
        "Registriere dich für einen Zugang. Nach der Prüfung bekommst du ein Benutzerkonto.",
      email: "E-Mail-Adresse",
      emailHint: "Damit meldest du dich später an.",
      firstName: "Vorname",
      lastName: "Nachname",
      birthday: "Geburtstag",
      honeypot: "Website",
      submit: "Registrierung senden",
      missing: "Bitte fülle dieses Feld aus.",
      invalidEmail: "Bitte gib eine gültige E-Mail-Adresse ein.",
      invalid:
        "Bitte prüfe deine Angaben: Die E-Mail-Adresse, ein Name oder der Geburtstag stimmt nicht.",
      failed:
        "Das Senden hat gerade nicht geklappt. Bitte versuche es später erneut.",
      toLogin: "Zurück zur Anmeldung",
      sentTitle: "Registrierung gesendet",
      sentMessage:
        "Danke! Sobald deine Registrierung geprüft ist, wird dein Zugang eingerichtet.",
    },
    requests: {
      title: "Registrierungen",
      backToList: "Zurück zu den Registrierungen",
      lead: "Prüfe neue Registrierungen und lege daraus ein Benutzerkonto an oder archiviere sie.",
      list: "Registrierungen",
      empty: "Keine offenen Registrierungen",
      emptyMessage:
        "Neue Registrierungen aus dem Registrierungsformular erscheinen hier.",
      emptyArchived: "Keine archivierten Registrierungen",
      emptyArchivedMessage: "Archivierte Registrierungen erscheinen hier.",
      filter: "Filter",
      onlyFilter: "nur",
      selectAll: "Alle auswählen",
      resetFilter: "Filter zurücksetzen",
      shown: "Anzeigen",
      order: "Sortieren",
      oldestFirst: "Älteste zuerst",
      newestFirst: "Neueste zuerst",
      showOpen: "Offen",
      showArchived: "Archiviert",
      statusOpen: "Offen",
      statusArchived: "Archiviert",
      archivedOn: (date: string): string => `Archiviert am ${date}`,
      loading: "Wird geladen …",
      loadFailed: "Die Registrierungen konnten nicht geladen werden.",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage: "Wähle links eine Registrierung.",
      submittedOn: (date: string): string => `Eingegangen am ${date}`,
      details: "Angaben",
      email: "E-Mail-Adresse",
      birthday: "Geburtstag",
      submittedAt: "Eingegangen am",
      archivedAt: "Archiviert am",
      decide: "Entscheiden",
      decisionTitle: "Über die Registrierung entscheiden",
      decision: "Was soll passieren?",
      newMemberDescription:
        "Legt ein Benutzerkonto und ein Mitglied mit diesen Namen an.",
      linkMember: "Mit Mitglied verknüpfen",
      linkMemberDescription:
        "Legt ein Benutzerkonto für ein bestehendes Mitglied ohne Konto an.",
      archiveDescription:
        "Legt die Registrierung beiseite. Sie lässt sich wiederherstellen.",
      submit: "Bestätigen",
      archive: "Archivieren",
      restore: "Wiederherstellen",
      cancel: "Abbrechen",
      archiveConfirmTitle: "Registrierung archivieren?",
      archiveConfirmDescription: (name: string): string =>
        `Die Registrierung von ${name} wird archiviert. Daraus kann erst wieder ein Konto angelegt werden, wenn sie wiederhergestellt ist.`,
      created: (date: string): string =>
        `Konto angelegt. Aktivierungs-E-Mail gesendet (Link gültig bis ${date}).`,
      invitationUnavailable: {
        "main-address-missing":
          "Es wird keine E-Mail verschickt: Die Hauptadresse der Seite fehlt. Ein Administrator trägt sie in der Konfiguration unter „Allgemein“ ein.",
        "mail-not-configured":
          "Es wird keine E-Mail verschickt: Der E-Mail-Versand ist nicht eingerichtet.",
      },
      invitation: {
        notSentTitle: "Konto angelegt",
        problems: {
          "main-address-missing":
            "Die Aktivierungs-E-Mail wurde nicht gesendet: Die Hauptadresse der Seite fehlt, die Links in E-Mails brauchen.",
          "mail-not-configured":
            "Die Aktivierungs-E-Mail wurde nicht gesendet: Der E-Mail-Versand ist nicht eingerichtet.",
          "not-delivered":
            "Die Aktivierungs-E-Mail konnte nicht zugestellt werden: Der Mailserver war nicht erreichbar oder hat sie abgelehnt.",
          "not-issued":
            "Die Aktivierungs-E-Mail wurde nicht gesendet: Der Link konnte nicht erstellt werden.",
        },
        passOn:
          "Gib den Aktivierungslink nur an diese Person weiter. Er wird nur jetzt angezeigt.",
        administratorIssues: "Ein Administrator kann einen Link ausstellen.",
        link: "Aktivierungslink",
        copy: "Kopieren",
        copied: "Kopiert",
        validUntil: (date: string): string =>
          `Gültig bis ${date}, nur einmal verwendbar.`,
        done: "Fertig",
      },
      archived: "Registrierung archiviert.",
      restored: "Registrierung wiederhergestellt.",
      emailTaken:
        "Das geht nicht: Es gibt schon einen Benutzer mit dieser E-Mail-Adresse.",
      member: "Mitglied",
      newMember: "Neues Mitglied anlegen",
      status: "Status",
      sinceLabel: "Ab dem (JJJJ-MM-TT)",
      sinceInvalid: "Bitte gib ein Datum wie 2026-10-01 ein.",
      memberHasAccount: "Dieses Mitglied hat schon ein Konto.",
      notPermitted:
        "Dir fehlt ein Recht, um Benutzer anzulegen oder Mitglieder anzulegen bzw. zu verknüpfen.",
      refused: "Das ging nicht: Die Registrierung gibt es nicht mehr.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
    },
  },
});
