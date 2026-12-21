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
      refused:
        "Das ging nicht: Der Eintrag existiert nicht mehr oder wird noch verwendet.",
      invalidPeriod:
        "Das Semester endet vor seinem Beginn oder überschneidet sich mit einem anderen Semester.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      delete: "Löschen",
      remove: "Entfernen",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage:
        "Wähle links einen Eintrag oder lege einen neuen an.",
      displayName: "Bezeichnung",
      nameMissing: "Bitte gib eine Bezeichnung an.",
    },
    semesters: {
      list: "Semester",
      empty: "Noch keine Semester.",
      create: "Neues Semester",
      newTitle: "Neues Semester",
      startsOn: "Beginn (JJJJ-MM-TT)",
      endsOn: "Ende (JJJJ-MM-TT)",
      dateInvalid: "Bitte gib ein Datum in der Form JJJJ-MM-TT an.",
      period: (startsOn: string, endsOn: string): string =>
        `${startsOn} bis ${endsOn}`,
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
    },
    positions: {
      list: "Chargen und Ämter, zum Sortieren ziehen",
      empty: "Noch keine Chargen und Ämter.",
      create: "Neue Charge oder neues Amt",
      newTitle: "Neue Charge oder neues Amt",
    },
  },
});
