import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

const MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

const MONTHS_SHORT = MONTHS.map((month) => month.slice(0, 3));

/**
 * The texts of the Events feature's screens.
 */
export const eventsMessages = defineCatalog({
  "de-DE": {
    common: {
      loading: "Wird geladen …",
      loadFailed: "Die Daten konnten nicht geladen werden.",
      saved: "Gespeichert.",
      deleted: "Gelöscht.",
      duplicated: "Dupliziert.",
      skipped: "Der Termin ist aus der Serie entfernt.",
      unskipped: "Der Termin ist wieder in der Serie.",
      cancelledDate: "Der Termin ist abgesagt.",
      uncancelled: "Die Absage ist zurückgenommen.",
      refused:
        "Das ging nicht: Der Eintrag existiert nicht mehr oder wurde geändert.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      titleMissing: "Bitte gib einen Titel an.",
      endsBeforeStart: "Der Termin endet vor seinem Beginn.",
      invalidRecurrence: "Die Wiederholung endet vor dem Beginn des Termins.",
      outsideSeries: "An diesem Tag findet der Termin nicht statt.",
      inUse:
        "Diese Verbindlichkeit wird noch von Terminen verwendet und lässt sich nicht löschen.",
      save: "Speichern",
      cancel: "Abbrechen",
      edit: "Bearbeiten",
      delete: "Löschen",
      dangerZone: "Gefahrenbereich",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage:
        "Wähle links einen Eintrag oder lege einen neuen an.",
      dateInvalid: "Bitte gib ein vollständiges Datum an.",
      dateTimeInvalid: "Bitte gib Datum und Uhrzeit an.",
    },
    time: {
      weekdays: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
      weekdaysFromMonday: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
      months: MONTHS,
      monthsShort: MONTHS_SHORT,
      oClock: "Uhr",
      sharp: "s.t.",
      academic: "c.t.",
      allDay: "ganztägig",
      until: "bis",
    },
    events: {
      title: "Termine",
      closeDetail: "Schließen",
      description:
        "Das Semesterprogramm: Kneipen, Convente, Stammtische und alles andere.",
      create: "Neuer Termin",
      list: "Termine",
      empty: "Keine Termine.",
      search: "Suchen",
      monthTitle: (month: number, year: number): string =>
        `${MONTHS[month - 1]} ${year}`,
      newTitle: "Neuer Termin",
      editTitle: "Termin bearbeiten",
      titleField: "Titel",
      startsAt: "Beginn",
      endsAt: "Ende",
      allDay: "Ganztägig",
      location: "Ort",
      dressCode: "Dresscode",
      dressCodes: [
        "Zivil",
        "Zivil mit Band",
        "Kleines Couleur",
        "Vollcouleur",
        "Festlich",
      ],
      address: "Adresse",
      addressHint:
        "Leer lassen für das Verbindungshaus. Kalender-Apps zeigen damit eine Karte.",
      house: "Verbindungshaus",
      descriptionField: "Beschreibung",
      obligation: "Verbindlichkeit",
      visibility: "Sichtbarkeit",
      internal: "Intern",
      public: "Öffentlich",
      internalText: "Intern – nur für Mitglieder",
      publicText: "Öffentlich – für alle auf der Website",
      publicBadge: "öffentlich",
      cancelledBadge: "abgesagt",
      cancelled: "Termin abgesagt",
      cancelledHint:
        "Der Termin bleibt sichtbar und in abonnierten Kalendern steht „Abgesagt:“ vor dem Titel. Zum Entfernen den Termin löschen.",
      addRepetition: "Wiederholung hinzufügen",
      removeRepetition: "Wiederholung entfernen",
      frequency: "Rhythmus",
      daily: "Täglich",
      weekly: "Wöchentlich",
      monthly: "Monatlich",
      interval: "Alle",
      intervalHint: {
        daily: "Tage",
        weekly: "Wochen",
        monthly: "Monate",
      },
      intervalInvalid: "Bitte gib eine ganze Zahl ab 1 an.",
      until: "Bis",
      repetition: "Wiederholung",
      repetitionText: (
        frequency: "daily" | "weekly" | "monthly",
        interval: number,
        until: string,
      ): string => {
        const every = {
          daily: ["Täglich", "Tage"],
          weekly: ["Wöchentlich", "Wochen"],
          monthly: ["Monatlich", "Monate"],
        }[frequency];
        return interval === 1
          ? `${every[0]} bis ${until}`
          : `Alle ${interval} ${every[1]} bis ${until}`;
      },
      details: "Termin",
      when: "Wann",
      openPage: "In neuem Tab öffnen",
      unskip: "Wiederherstellen",
      skippedTitle: "Entfernte Termine",
      skippedDate: (date: string): string => `Entfernt: ${date}`,
      actions: (title: string): string => `Aktionen für ${title}`,
      duplicate: "Duplizieren",
      skip: "Einzelnen Termin entfernen",
      skipTitle: "Einzelnen Termin entfernen",
      skipDescription:
        "Der Termin verschwindet überall, auch aus abonnierten Kalendern; die übrige Serie bleibt. Um ihn sichtbar abzusagen, nutze stattdessen „Einzelnen Termin absagen“.",
      skipDate: "Datum",
      skipSubmit: "Entfernen",
      cancelDate: "Einzelnen Termin absagen",
      cancelDateTitle: "Einzelnen Termin absagen",
      cancelDateDescription:
        "Der Termin bleibt an diesem Tag sichtbar und wird als abgesagt angezeigt; die übrige Serie bleibt.",
      cancelDateSubmit: "Absagen",
      cancelledTitle: "Abgesagte Termine",
      cancelledDate: (date: string): string => `Abgesagt am ${date}`,
      uncancel: "Absage zurücknehmen",
      deleteTitle: "Termin löschen?",
      deleteDescription: (title: string): string =>
        `„${title}“ wird mit allen Wiederholungen gelöscht. Das lässt sich nicht rückgängig machen. Um ihn sichtbar abzusagen, bearbeite ihn stattdessen.`,
    },
    occurrences: {
      title: "Veranstaltungen",
      openPage: "Seite öffnen",
      description:
        "Das Programm der Verbindung: Kneipen, Convente, Stammtische und mehr.",
      views: "Ansicht",
      list: "Liste",
      calendar: "Kalender",
      today: "Heute",
      todayMarker: (day: string): string => `Heute · ${day}`,
      previousYear: "Vorjahr",
      nextYear: "Folgejahr",
      internalBadge: "intern",
      noSemester: "Kein Semester",
      empty: "Keine Veranstaltungen.",
      back: "Zurück zu den Veranstaltungen",
      nextDates: "Nächste Termine",
    },
    obligations: {
      title: "Verbindlichkeiten",
      description:
        "Wie verbindlich ein Termin ist. Das Kürzel steht bei jedem Termin.",
      list: "Verbindlichkeiten, zum Sortieren ziehen",
      order: "Reihenfolge",
      empty: "Noch keine Verbindlichkeiten.",
      create: "Neue Verbindlichkeit",
      newTitle: "Neue Verbindlichkeit",
      editTitle: "Verbindlichkeit bearbeiten",
      details: "Verbindlichkeit",
      displayName: "Name",
      nameMissing: "Bitte gib einen Namen an.",
      abbreviation: "Kürzel",
      abbreviationHint: "Steht bei jedem Termin, etwa ho für hochoffiziell.",
      abbreviationMissing: "Bitte gib ein Kürzel an.",
      delete: "Verbindlichkeit löschen",
      deleteHint: "Lässt sich nur löschen, solange kein Termin sie verwendet.",
      deleteTitle: "Verbindlichkeit löschen?",
      deleteDescription: (name: string): string =>
        `„${name}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`,
    },
    feeds: {
      personal: "Persönlicher Kalender",
      personalHint:
        "Alle Termine, die du in der App sehen darfst. Gib den Link nicht weiter.",
      copy: "Link kopieren",
      copied: "Link kopiert.",
      open: "In Kalender-App öffnen",
      renew: "Link erneuern",
      renewed: "Neuer Link erstellt.",
      renewTitle: "Persönlichen Link erneuern?",
      renewDescription:
        "Der bisherige Link funktioniert sofort nicht mehr. Kalender, die ihn abonniert haben, musst du mit dem neuen Link neu abonnieren.",
      providers:
        "Google und Apple rufen abonnierte Kalender von ihren eigenen Servern ab. Die Termine deines persönlichen Links gehen dabei auch über deren Server.",
    },
  },
});
