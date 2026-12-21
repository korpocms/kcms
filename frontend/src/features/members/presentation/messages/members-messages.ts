import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Members feature's screens.
 */
export const membersMessages = defineCatalog({
  "de-DE": {
    common: {
      loading: "Wird geladen …",
      loadFailed: "Die Daten konnten nicht geladen werden.",
      saved: "Gespeichert.",
      refused:
        "Das ging nicht: Der Eintrag existiert nicht mehr oder wird noch verwendet.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      cancel: "Abbrechen",
      edit: "Bearbeiten",
      delete: "Löschen",
      remove: "Entfernen",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage:
        "Wähle links einen Eintrag oder lege einen neuen an.",
    },
    members: {
      list: "Mitglieder",
      empty: "Noch keine Mitglieder.",
      create: "Neues Mitglied",
      newTitle: "Neues Mitglied",
      firstName: "Vorname",
      lastName: "Nachname",
      names: "Stammdaten",
      editNames: "Stammdaten bearbeiten",
      editGroup: (group: string): string => `${group} bearbeiten`,
      emptyValue: "Nicht angegeben",
      delete: "Mitglied löschen",
      fieldMissing: "Bitte fülle dieses Feld aus.",
      fieldTooLong: "Die Eingabe ist zu lang.",
      fieldInvalid: "Die Eingabe hat nicht die erwartete Form.",
      fieldsRefused:
        "Die Angaben wurden nicht übernommen: Ein Wert passt nicht oder ist schon vergeben.",
      noStatus: "Ohne Status",
      history: "Statusverlauf",
      historyEmpty: "Noch kein Status eingetragen.",
      since: (status: string, date: string): string => `${status} seit ${date}`,
      addStatusTitle: "Status eintragen",
      editStatusTitle: "Status korrigieren",
      status: "Status",
      sinceLabel: "Ab dem (JJJJ-MM-TT)",
      addStatus: "Status eintragen",
      unknownStatus: "Unbekannter Status",
      account: "Benutzerkonto",
      accountLabel: "Konto",
      noAccount: "Kein Konto verknüpft",
      linkedAccount: "Verknüpft",
      accountOption: (name: string, email: string): string =>
        `${name} (${email})`,
      editAccount: "Benutzerkonto verknüpfen",
      accountRefused:
        "Das ging nicht: Das Konto gehört schon zu einem anderen Mitglied oder existiert nicht mehr.",
    },
    statuses: {
      list: "Status, zum Sortieren ziehen",
      empty: "Noch keine Status.",
      create: "Neuer Status",
      newTitle: "Neuer Status",
      displayName: "Bezeichnung",
      nameMissing: "Bitte gib eine Bezeichnung an.",
      isMember: "Zählt als Mitglied",
      yes: "Ja",
      no: "Nein",
      countsAsMember: "Zählt als Mitglied",
      countsNotAsMember: "Zählt nicht als Mitglied",
    },
  },
});
