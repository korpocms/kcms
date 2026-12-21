import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Semesters feature's screens.
 */
export const semestersMessages = defineCatalog({
  "de-DE": {
    common: {
      loading: "Wird geladen …",
      loadFailed: "Die Daten konnten nicht geladen werden.",
      saved: "Gespeichert.",
      deleted: "Gelöscht.",
      removed: "Entfernt.",
      refused:
        "Das ging nicht: Der Eintrag existiert nicht mehr oder wird noch verwendet.",
      invalidPeriod:
        "Das Semester endet vor seinem Beginn oder überschneidet sich mit einem anderen Semester.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      cancel: "Abbrechen",
      edit: "Bearbeiten",
      delete: "Löschen",
      remove: "Entfernen",
      dangerZone: "Gefahrenbereich",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage:
        "Wähle links einen Eintrag oder lege einen neuen an.",
      displayName: "Bezeichnung",
      nameMissing: "Bitte gib eine Bezeichnung an.",
    },
    semesters: {
      title: "Semester",
      description:
        "Semester mit Beginn und Ende, und wer darin welchen Posten hält.",
      list: "Semester",
      empty: "Noch keine Semester.",
      emptyTitle: "Noch keine Semester",
      emptyMessage: "Lege das erste Semester an, um seine Posten zu besetzen.",
      create: "Neues Semester",
      newTitle: "Neues Semester",
      editTitle: "Semester bearbeiten",
      current: "Aktuelles Semester",
      currentShort: "Aktuell",
      period: "Zeitraum",
      startsOn: "Beginn",
      endsOn: "Ende",
      dateInvalid: "Bitte gib ein vollständiges Datum an.",
      periodText: (startsOn: string, endsOn: string): string =>
        `${startsOn} bis ${endsOn}`,
      delete: "Semester löschen",
      deleteHint:
        "Lässt sich nur löschen, solange darin kein Posten besetzt ist.",
      deleteTitle: "Semester löschen?",
      deleteDescription: (name: string): string =>
        `Das Semester „${name}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`,
      assignments: "Posten",
      assignmentsEmpty: "In diesem Semester ist noch kein Posten besetzt.",
      assignment: (position: string, member: string): string =>
        `${position}: ${member}`,
      unknown: "Unbekannt",
      addAssignmentTitle: "Posten besetzen",
      position: "Posten",
      member: "Mitglied",
      addAssignment: "Besetzen",
      removeTitle: "Besetzung entfernen?",
      removeDescription: (position: string, member: string): string =>
        `${member} hält „${position}“ in diesem Semester dann nicht mehr.`,
    },
    positions: {
      title: "Posten",
      description:
        "Die Posten, die Mitglieder in einem Semester halten können, in ihrer Reihenfolge.",
      list: "Posten, zum Sortieren ziehen",
      empty: "Noch keine Posten.",
      emptyTitle: "Noch keine Posten",
      emptyMessage:
        "Lege die Posten an, die Mitglieder in einem Semester halten können.",
      create: "Neuer Posten",
      newTitle: "Neuer Posten",
      editTitle: "Posten umbenennen",
      details: "Posten",
      delete: "Posten löschen",
      deleteHint:
        "Lässt sich nur löschen, solange er in keinem Semester besetzt ist.",
      deleteTitle: "Posten löschen?",
      deleteDescription: (name: string): string =>
        `„${name}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`,
      permissionsDescription:
        "Wer diesen Posten im aktuellen Semester innehat, erhält diese Rechte zusätzlich zu den Rechten aus Status und anderen Posten.",
    },
  },
});
