import { defineCatalog } from "../../../../core/i18n/public-api/catalog";
import { searchLabels } from "../../../../core/i18n/public-api/search-labels";

/**
 * The texts of the Photos feature's screens (PRD 013).
 */
export const photosMessages = defineCatalog({
  "de-DE": {
    search: searchLabels["de-DE"],
    title: "Fotos",
    description: "Alle Veranstaltungen mit Fotos, die neuesten zuerst.",
    loading: "Fotos werden geladen …",
    loadFailed: "Die Fotos konnten nicht geladen werden.",
    upload: "Fotos hochladen",
    albums: {
      label: "Alben",
      search: "Veranstaltung suchen",
      searchExample: "Veranstaltung suchen, z. B. Weihnachten 2021",
      noMatch: "Keine Veranstaltung mit Fotos passt zu Suche und Filter.",
      noSemester: "Vor dem ersten Semester",
      emptySemester: "Keine Fotos in diesem Semester.",
      add: "Fotos hinzufügen",
      withoutPhotos: (count: number) =>
        count === 0
          ? "Alle Veranstaltungen haben Fotos"
          : count === 1
            ? "1 Veranstaltung ohne Fotos"
            : `${count} Veranstaltungen ohne Fotos`,
      retry: "Erneut versuchen",
      count: (count: number) => (count === 1 ? "1 Foto" : `${count} Fotos`),
      eventCount: (count: number) =>
        count === 1 ? "1 Veranstaltung" : `${count} Veranstaltungen`,
      emptyTitle: "Noch keine Fotos",
      emptyMessage:
        "Fotos gehören immer zu einer Veranstaltung. Sobald jemand Fotos hochlädt, erscheint die Veranstaltung hier.",
      emptyMessageUpload:
        "Fotos gehören immer zu einer Veranstaltung. Wähle eine aus und lade die ersten Fotos hoch.",
    },
    picker: {
      title: "Fotos hochladen",
      description:
        "Wähle die Veranstaltung und die Fotos. Hochgeladen wird erst mit „Hochladen“.",
      search: "Veranstaltung suchen",
      searchExample: "Veranstaltung suchen, z. B. Weihnachten 2021",
      events: "Veranstaltung",
      noMatch: "Keine Veranstaltung passt zur Suche.",
      count: (count: number) =>
        count === 0
          ? "noch keine Fotos"
          : count === 1
            ? "1 Foto"
            : `${count} Fotos`,
      detail: (day: string, count: string) => `${day} · ${count}`,
      photos: "Fotos",
      dropHint: "Zieh Fotos in diese Leiste oder wähle sie aus.",
      pickPhotos: "Fotos auswählen",
      dropping: "Zum Hinzufügen loslassen",
      noFiles: "Noch keine Fotos ausgewählt.",
      files: (count: number) =>
        count === 1 ? "1 Foto ausgewählt" : `${count} Fotos ausgewählt`,
      clear: "Auswahl leeren",
      previews: "Ausgewählte Fotos",
      remove: (name: string) => `${name} entfernen`,
      choose: "Veranstaltung wählen",
      change: "Ändern",
      close: "Schließen",
      latest: "Die letzten Veranstaltungen",
      found: "Gefundene Veranstaltungen",
      submit: "Hochladen",
      cancel: "Abbrechen",
      loading: "Veranstaltungen werden geladen …",
      loadFailed: "Die Veranstaltungen konnten nicht geladen werden.",
    },
    album: {
      description: (day: string, count: string) => `${day} · ${count}`,
      photos: "Fotos",
      shownOf: (shown: number, total: number) =>
        `${shown} von ${total} ${total === 1 ? "Foto" : "Fotos"}`,
      empty: "Noch keine Fotos. Lade sie mit „Hochladen“ hoch.",
      emptyReadOnly: "Noch keine Fotos.",
      noMatch: "Kein Foto passt zum Filter.",
      missing:
        "Diese Veranstaltung gibt es nicht, oder du darfst sie nicht sehen.",
      internal: "Intern",
      public: "Öffentlich",
      publicBadge: "öffentlich",
      ownBadge: "von mir",
      mine: "Von mir",
      unknownUploader: "Unbekannt",
      open: (name: string) => `${name} groß ansehen`,
      keyboardHint: "Pfeiltasten wechseln das Foto, Eingabe öffnet es.",
      selectKeyboardHint:
        "Pfeiltasten wechseln das Foto, Leertaste wählt es aus.",
      select: (name: string) => `${name} auswählen`,
    },
    filter: {
      visibility: "Sichtbarkeit",
      grouping: "Gruppieren",
      byVisibility: "Nach Sichtbarkeit",
      uploader: "Hochgeladen von",
      byUploader: "Nach Person",
      ungrouped: "Nicht gruppieren",
      semester: "Semester",
      bySemester: "Nach Semester",
      photos: "Fotos",
      withPhotos: "Mit Fotos",
      withoutPhotos: "Ohne Fotos",
    },
    uploads: {
      button: "Hochladen",
      list: "Uploads",
      waiting: "Wartet",
      done: "Hochgeladen",
      unreadable:
        "Das ist kein Bild, das dein Browser lesen kann. Wähle ein JPEG-, PNG- oder WebP-Bild.",
      unsupported: "Das ist kein JPEG-, PNG- oder WebP-Bild.",
      tooLarge: "Das Bild ist zu groß.",
      unavailable: "Der Server kann gerade keine Bilder verarbeiten.",
      unknownEvent: "Diese Veranstaltung gibt es nicht mehr.",
      failed: "Das Hochladen hat nicht geklappt. Bitte versuche es erneut.",
    },
    progress: {
      open: "Details öffnen",
      close: "Schließen",
      waiting: (total: number) =>
        total === 1 ? "1 Foto wartet" : `${total} Fotos warten`,
      running: (done: number, total: number) =>
        `Lädt hoch: ${done} von ${total}`,
      done: (total: number) =>
        total === 1 ? "1 Foto hochgeladen" : `${total} Fotos hochgeladen`,
      doneOf: (done: number, total: number) =>
        `${done} von ${total} hochgeladen`,
      failed: (count: number) =>
        count === 1
          ? "1 Foto nicht hochgeladen"
          : `${count} Fotos nicht hochgeladen`,
      inEvents: (events: string) => `in ${events}`,
      events: (count: number) => `${count} Veranstaltungen`,
      panelDescription: (events: string, title: string) =>
        `${events} · ${title}`,
      panelRunning: "Fotos werden hochgeladen",
      panelDone: "Fotos hochgeladen",
      panelFailed: "Nicht alle Fotos hochgeladen",
      noteRunning:
        "Schließt du die Leiste, läuft das Hochladen weiter, auch auf anderen Seiten.",
      noteDone: "Die neuen Fotos sind intern.",
      noteFailed:
        "Wähle die Fotos, die nicht hochgeladen wurden, noch einmal aus, etwa in einem anderen Format.",
      album: "Album ansehen",
    },
    selection: {
      label: "Auswahl",
      start: "Auswählen",
      done: "Fertig",
      none: "Noch kein Foto ausgewählt",
      count: (count: number) => `${count} ausgewählt`,
      makePublic: "Öffentlich machen",
      makeInternal: "Intern machen",
      delete: "Löschen",
      deleteOthers: (count: number) =>
        count === 1
          ? "1 ausgewähltes Foto ist nicht von dir. Löschen kannst du nur deine eigenen."
          : `${count} ausgewählte Fotos sind nicht von dir. Löschen kannst du nur deine eigenen.`,
      selectAll: "Alle auswählen",
      download: "Herunterladen",
      tooMany: (max: number) =>
        `Höchstens ${max} Fotos auf einmal herunterladen`,
    },
    delete: {
      title: (count: number) =>
        count === 1 ? "1 Foto löschen?" : `${count} Fotos löschen?`,
      description:
        "Das Löschen ist endgültig und kann nicht rückgängig gemacht werden.",
      confirm: "Löschen",
      cancel: "Abbrechen",
    },
    changed: {
      deleted: (count: number) =>
        count === 1 ? "1 Foto gelöscht." : `${count} Fotos gelöscht.`,
      madePublic: (count: number) =>
        count === 1
          ? "1 Foto ist jetzt öffentlich."
          : `${count} Fotos sind jetzt öffentlich.`,
      madeInternal: (count: number) =>
        count === 1
          ? "1 Foto ist jetzt intern."
          : `${count} Fotos sind jetzt intern.`,
      unknownPhoto:
        "Ein Foto gibt es nicht mehr. Die Ansicht ist jetzt aktuell.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
    },
    viewer: {
      title: (position: number, total: number) =>
        `Foto ${position} von ${total}`,
      details: "Infos zum Foto",
      event: "Veranstaltung",
      eventValue: (title: string, day: string) => `${title}, ${day}`,
      takenAt: "Aufgenommen",
      uploadedAt: "Hochgeladen",
      uploadedBy: "Hochgeladen von",
      previous: "Vorheriges Foto",
      next: "Nächstes Foto",
      download: "Herunterladen",
      expand: "Groß ansehen",
      close: "Schließen",
    },
  },
});
