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
      deleted: "Gelöscht.",
      refused:
        "Das ging nicht: Der Eintrag existiert nicht mehr oder wird noch verwendet.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      cancel: "Abbrechen",
      edit: "Bearbeiten",
      delete: "Löschen",
      remove: "Entfernen",
      dangerZone: "Gefahrenbereich",
      filter: "Filter",
      resetFilter: "Filter zurücksetzen",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage:
        "Wähle links einen Eintrag oder lege einen neuen an.",
    },
    profile: {
      noStatus: "Ohne Status",
      notLinkedTitle: "Kein Mitglied verknüpft",
      notLinkedMessage:
        "Dein Konto ist noch mit keinem Mitglied verknüpft. Bitte wende dich an die Verwaltung.",
    },
    members: {
      list: "Mitglieder",
      description:
        "Stammdaten, Statusverlauf und Benutzerkonto der Mitglieder.",
      empty: "Noch keine Mitglieder.",
      emptyMessage:
        "Lege das erste Mitglied an, um seine Stammdaten und seinen Status zu pflegen.",
      create: "Mitglied anlegen",
      newTitle: "Neues Mitglied",
      firstName: "Vorname",
      lastName: "Nachname",
      names: "Stammdaten",
      editNames: "Stammdaten bearbeiten",
      editGroup: (group: string): string => `${group} bearbeiten`,
      emptyValue: "Nicht angegeben",
      delete: "Mitglied löschen",
      deleteHint:
        "Löscht das Mitglied mit Statusverlauf und allen Angaben. Das lässt sich nicht rückgängig machen.",
      deleteTitle: "Mitglied löschen?",
      deleteConsequence: (name: string): string =>
        `${name} wird mit Statusverlauf und allen Angaben gelöscht. Das lässt sich nicht rückgängig machen.`,
      removeStatusTitle: "Status entfernen?",
      removeStatusConsequence: (change: string): string =>
        `„${change}“ wird aus dem Statusverlauf entfernt.`,
      fieldMissing: "Bitte fülle dieses Feld aus.",
      fieldTooLong: "Die Eingabe ist zu lang.",
      fieldInvalid: "Die Eingabe hat nicht die erwartete Form.",
      fieldsRefused:
        "Die Angaben wurden nicht übernommen: Ein Wert passt nicht oder ist schon vergeben.",
      noStatus: "Ohne Status",
      allStatuses: "Alle",
      sort: "Sortieren",
      byName: "Name",
      byStatus: "Status",
      history: "Statusverlauf",
      historyEmpty: "Noch kein Status eingetragen.",
      since: (status: string, date: string): string => `${status} seit ${date}`,
      changeActions: (change: string): string => `Aktionen für ${change}`,
      addStatusTitle: "Status eintragen",
      editStatusTitle: "Status korrigieren",
      status: "Status",
      sinceLabel: "Ab dem (JJJJ-MM-TT)",
      addStatus: "Status eintragen",
      unknownStatus: "Unbekannter Status",
      departure: "Austritt und Tod",
      departureHint:
        "Ab diesem Tag zählt die Person nicht mehr als Mitglied. Leer lassen, wenn es nicht zutrifft.",
      leftAt: "Ausgetreten am",
      diedAt: "Verstorben am",
      editDeparture: "Austritt und Tod bearbeiten",
      leftAtLabel: "Ausgetreten am (JJJJ-MM-TT)",
      diedAtLabel: "Verstorben am (JJJJ-MM-TT)",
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
    directory: {
      title: "Personen",
      describeMembers:
        "Alle, deren Status als Mitglied zählt. Ausgetretene und Verstorbene findest du im Filter.",
      describeOthers:
        "Personen, deren Status nicht als Mitglied zählt, wie der Damenflor, oder die keinen Status haben.",
      describeLeft: "Personen, die ausgetreten sind, mit ihrem letzten Status.",
      describeDied: "Verstorbene, mit ihrem letzten Status.",
      describeAll: "Alle Personen der Verbindung.",
      grid: "Personen",
      empty: "Keine Personen für diesen Filter.",
      loadFailed: "Die Personen konnten nicht geladen werden.",
      filter: "Filter",
      reset: "Filter zurücksetzen",
      show: "Zeigen",
      scopeMembers: "Mitglieder",
      scopeOthers: "Weitere Personen",
      scopeLeft: "Ausgetreten",
      scopeDied: "Verstorben",
      scopeAll: "Alle",
      scopeOption: (label: string, count: number): string =>
        `${label} (${count})`,
      group: "Gruppieren",
      byStatus: "Nach Status",
      ungrouped: "Nicht gruppieren",
      sort: "Sortieren",
      byLastName: "Nachname",
      byFirstName: "Vorname",
      byJoined: "Eintritt, früheste zuerst",
      noStatus: "Ohne Status",
      joinedIn: (year: string): string => `seit ${year}`,
      joinedUnknown: "Eintritt unbekannt",
      leftOn: (date: string): string => `Ausgetreten am ${date}`,
      diedOn: (date: string): string => `† ${date}`,
    },
    statuses: {
      title: "Mitgliedsstatus",
      description:
        "Die Status, die ein Mitglied haben kann, in ihrer Reihenfolge.",
      list: "Status, zum Sortieren ziehen",
      empty: "Noch keine Status.",
      emptyMessage:
        "Lege Status wie Fux oder Bursch an, um sie Mitgliedern einzutragen.",
      create: "Status anlegen",
      editTitle: "Status bearbeiten",
      duplicate: "Duplizieren",
      duplicateTitle: "Status duplizieren",
      copyName: (name: string): string => `${name} (Kopie)`,
      delete: "Status löschen",
      deleteTitle: "Status löschen?",
      deleteConsequence: (name: string): string =>
        `„${name}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`,
      newTitle: "Neuer Status",
      displayName: "Bezeichnung",
      nameMissing: "Bitte gib eine Bezeichnung an.",
      isMember: "Zählt als Mitglied",
      yes: "Ja",
      no: "Nein",
      countsAsMember: "Zählt als Mitglied",
      countsNotAsMember: "Zählt nicht als Mitglied",
      kind: "Art",
      allStatuses: "Alle",
      permissionsDescription:
        "Mitglieder mit diesem Status erhalten diese Rechte zusätzlich zu den Rechten aus ihren Funktionen.",
    },
  },
});
