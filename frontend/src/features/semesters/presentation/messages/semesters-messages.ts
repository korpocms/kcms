import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Semesters feature's screens.
 */
export const semestersMessages = defineCatalog({
  "de-DE": {
    common: {
      loading: "Wird geladen …",
      loadFailed: "Die Daten konnten nicht geladen werden.",
      guessed: "Ähnlich geschrieben oder gesprochen",
      saved: "Gespeichert.",
      archived: "Archiviert.",
      restored: "Wiederhergestellt.",
      deleted: "Gelöscht.",
      removed: "Entfernt.",
      refused:
        "Das ging nicht: Der Eintrag existiert nicht mehr oder wird noch verwendet.",
      startTaken: "An diesem Tag beginnt schon ein anderes Semester.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      close: "Schließen",
      ownCharge: "Die eigene Charge kann nur jemand anderes dechargieren.",
      save: "Speichern",
      cancel: "Abbrechen",
      edit: "Bearbeiten",
      delete: "Löschen",
      remove: "Entfernen",
      dangerZone: "Gefahrenbereich",
      filter: "Filter",
      resetFilter: "Filter zurücksetzen",
      shown: "Anzeigen",
      order: "Sortieren",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage:
        "Wähle links einen Eintrag oder lege einen neuen an.",
      displayName: "Bezeichnung",
      nameMissing: "Bitte gib eine Bezeichnung an.",
      custom: "Benutzerdefiniert",
      queryInvalid: "Diese Suche lässt sich hier nicht ausführen.",
      outsideViewHint: "Geht nur in der globalen Suche – dort öffnen",
      invalidHint: "Suche unklar – in der globalen Suche erklären lassen",
      loadMore: "Weitere laden",
      loadMoreFailed: "Weitere Einträge konnten nicht geladen werden.",
    },
    semesters: {
      title: "Semester",
      description:
        "Semester mit ihrem Beginn, und wer darin welche Funktion innehat. Ein Semester dauert bis zum Beginn des nächsten.",
      list: "Semester",
      backToList: "Zurück zu den Semestern",
      empty: "Noch keine Semester.",
      emptyTitle: "Noch keine Semester",
      emptyMessage:
        "Lege das erste Semester an, um seine Funktionen zu besetzen.",
      create: "Neues Semester",
      newTitle: "Neues Semester",
      editTitle: "Semester bearbeiten",
      current: "Aktuelles Semester",
      currentShort: "Aktuell",
      period: "Zeitraum",
      startsOn: "Beginn",
      startsOnHint:
        "Das Semester dauert bis zum Beginn des nächsten; das vorige endet am Tag davor.",
      dateInvalid: "Bitte gib ein vollständiges Datum an.",
      periodText: (startsOn: string, endsOn: string): string =>
        `${startsOn} bis ${endsOn}`,
      open: "offen",
      delete: "Semester löschen",
      deleteHint:
        "Lässt sich nur löschen, solange darin keine Funktion besetzt ist.",
      deleteTitle: "Semester löschen?",
      deleteDescription: (name: string): string =>
        `Das Semester „${name}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`,
      assignments: "Funktionsträger",
      allPeriods: "Alle",
      upcoming: "Laufende und kommende",
      past: "Vergangene",
      newestFirst: "Neueste zuerst",
      oldestFirst: "Älteste zuerst",
      search: "Semester durchsuchen",
      searchExample: "z. B. WS 2025 endet-ab:heute",
      nothingFound: "Keine Semester gefunden.",
      charges: "Chargen",
      chargesEmpty: "In diesem Semester ist noch keine Charge besetzt.",
      offices: "Ämter",
      officesEmpty: "In diesem Semester ist noch kein Amt besetzt.",
      assignment: (position: string, member: string): string =>
        `${position}: ${member}`,
      unknown: "Unbekannt",
      discharged: "Dechargiert",
      notDischarged: "Nicht dechargiert",
      discharge: "Dechargieren",
      undoDischarge: "Dechargierung zurücknehmen",
      assignmentActions: (assignment: string): string =>
        `Aktionen für ${assignment}`,
      addAssignmentTitle: "Funktion besetzen",
      position: "Funktion",
      member: "Mitglied",
      addAssignment: "Besetzen",
      removeTitle: "Besetzung entfernen?",
      removeDescription: (position: string, member: string): string =>
        `${member} hält „${position}“ in diesem Semester dann nicht mehr.`,
    },
    chargen: {
      title: "Chargen und Ämter",
      description:
        "Wer in welchem Semester welche Charge oder welches Amt innehatte, das neueste Semester zuerst.",
      table: "Chargen und Ämter",
      search: "Chargen und Ämter durchsuchen",
      searchExample: "z. B. charge:Senior mitglied:Weber",
      semester: "Semester",
      position: "Charge/Amt",
      member: "Mitglied",
      discharged: "Dechargiert",
      yes: "Ja",
      no: "Nein",
      office: "Amt",
      unknown: "Unbekannt",
      abbreviationSuffix: (abbreviation: string): string =>
        ` (${abbreviation})`,
      kind: "Art",
      both: "Chargen und Ämter",
      chargesOnly: "Nur Chargen",
      officesOnly: "Nur Ämter",
      anyDischarged: "Egal",
      dischargedOnly: "Dechargiert",
      notDischargedOnly: "Nicht dechargiert",
      emptyTitle: "Noch keine Chargen oder Ämter",
      emptyMessage:
        "Sobald in einem Semester eine Funktion besetzt ist, steht sie hier.",
      nothingFound: "Keine Chargen oder Ämter gefunden",
      nothingFoundMessage:
        "Ändere die Suche oder setze den Filter zurück, um mehr zu sehen.",
      invalidMessage:
        "Der Hinweis unter dem Suchfeld öffnet die globale Suche, die erklärt, was nicht stimmt.",
      shown: (shown: number, total: number): string =>
        `${shown} von ${total} angezeigt`,
    },
    positions: {
      title: "Funktionen",
      description:
        "Die Funktionen, die Mitglieder in einem Semester innehaben können, in ihrer Reihenfolge.",
      list: "Funktionen, zum Sortieren ziehen",
      order: "Reihenfolge",
      empty: "Noch keine Funktionen.",
      emptyTitle: "Noch keine Funktionen",
      emptyMessage:
        "Lege die Funktionen an, die Mitglieder in einem Semester innehaben können.",
      create: "Neue Funktion",
      newTitle: "Neue Funktion",
      editTitle: "Funktion bearbeiten",
      duplicate: "Duplizieren",
      duplicateTitle: "Funktion duplizieren",
      details: "Funktion",
      abbreviation: "Kürzel",
      abbreviationHint: "Steht hinter dem Namen, etwa x für den Senior.",
      abbreviationMissing: "Bitte gib ein Kürzel an.",
      chargeHint:
        "Chargen entlastet der Convent; ihr Kürzel steht hinter dem Namen.",
      copyName: (name: string): string => `${name} (Kopie)`,
      summary: (kind: string, abbreviation: string | null): string =>
        abbreviation === null ? kind : `${kind} · ${abbreviation}`,
      kind: "Art",
      charge: "Charge",
      office: "Amt",
      allKinds: "Alle",
      charges: "Chargen",
      offices: "Ämter",
      activeOnly: "Ohne archivierte",
      withArchived: "Mit archivierten",
      archived: "Archiviert",
      archive: "Archivieren",
      restore: "Wiederherstellen",
      archivedNotice:
        "Diese Funktion ist archiviert: Sie lässt sich weder besetzen noch bearbeiten, auch ihre Rechte nicht. Wer sie innehatte, bleibt eingetragen und behält ihre Rechte.",
      delete: "Funktion löschen",
      deleteHint:
        "Lässt sich nur löschen, solange sie in keinem Semester besetzt ist. Sonst archiviere sie.",
      deleteTitle: "Funktion löschen?",
      deleteDescription: (name: string): string =>
        `„${name}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`,
      permissionsDescription:
        "Wer diese Funktion im aktuellen Semester innehat, erhält diese Rechte zusätzlich zu den Rechten aus Status und anderen Funktionen. Während der Übergabezeit rund um den Semesterwechsel haben sie die bisherigen und die neuen Funktionsträger.",
    },
    settings: {
      title: "Semester",
      description:
        "Wie lange die Rechte einer Funktion beim Semesterwechsel übergeben werden.",
      loading: "Die Einstellungen der Semester werden geladen …",
      loadFailed:
        "Die Einstellungen der Semester konnten nicht geladen werden.",
      handoverDays: "Übergabezeit in Tagen",
      handoverHint:
        "So viele Tage vor und nach dem Semesterwechsel haben die bisherigen und die neuen Funktionsträger beide die Rechte ihrer Funktion, etwa damit der alte Kassenwart die Bücher abschließen kann. 28 Tage sind 4 Wochen; 0 übergibt genau am ersten Tag des Semesters.",
      handoverInvalid: "Gib eine ganze Zahl von 0 bis 90 an.",
      rejected: "Bitte prüfe die markierten Angaben.",
      saveFailed: "Das Speichern hat nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      saved: "Die Übergabezeit ist gespeichert.",
    },
  },
});
