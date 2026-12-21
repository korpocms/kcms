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
        "Semester mit Beginn und Ende, und wer darin welche Charge oder welches Amt hält.",
      list: "Semester",
      empty: "Noch keine Semester.",
      emptyTitle: "Noch keine Semester",
      emptyMessage:
        "Lege das erste Semester an, um seine Chargen und Ämter zu besetzen.",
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
        "Lässt sich nur löschen, solange darin keine Charge und kein Amt besetzt ist.",
      deleteTitle: "Semester löschen?",
      deleteDescription: (name: string): string =>
        `Das Semester „${name}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`,
      assignments: "Chargen und Ämter",
      assignmentsEmpty:
        "In diesem Semester ist noch keine Charge und kein Amt besetzt.",
      assignment: (position: string, member: string): string =>
        `${position}: ${member}`,
      unknown: "Unbekannt",
      addAssignmentTitle: "Charge oder Amt besetzen",
      position: "Charge oder Amt",
      member: "Mitglied",
      addAssignment: "Besetzen",
      removeTitle: "Besetzung entfernen?",
      removeDescription: (position: string, member: string): string =>
        `${member} hält „${position}“ in diesem Semester dann nicht mehr.`,
    },
    positions: {
      title: "Chargen und Ämter",
      description:
        "Die Chargen und Ämter, die Mitglieder in einem Semester halten können, in ihrer Reihenfolge.",
      list: "Chargen und Ämter, zum Sortieren ziehen",
      empty: "Noch keine Chargen und Ämter.",
      emptyTitle: "Noch keine Chargen und Ämter",
      emptyMessage:
        "Lege die Chargen und Ämter an, die Mitglieder in einem Semester halten können.",
      create: "Neue Charge oder neues Amt",
      newTitle: "Neue Charge oder neues Amt",
      editTitle: "Charge oder Amt umbenennen",
      details: "Charge oder Amt",
      delete: "Charge oder Amt löschen",
      deleteHint:
        "Lässt sich nur löschen, solange sie in keinem Semester besetzt ist.",
      deleteTitle: "Charge oder Amt löschen?",
      deleteDescription: (name: string): string =>
        `„${name}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`,
      permissionsDescription:
        "Wer dieses Amt im aktuellen Semester innehat, erhält diese Rechte zusätzlich zu den Rechten aus Status und anderen Ämtern.",
    },
  },
});
