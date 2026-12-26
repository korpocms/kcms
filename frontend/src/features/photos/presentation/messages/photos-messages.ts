import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Photos feature's screens (PRD 013).
 */
export const photosMessages = defineCatalog({
  "de-DE": {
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
      count: (count: number) => (count === 1 ? "1 Foto" : `${count} Fotos`),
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
      suggestions:
        "Die letzten Veranstaltungen. Ältere findest du über die Suche.",
      noMatch: "Keine Veranstaltung passt zur Suche.",
      count: (count: number) =>
        count === 0
          ? "noch keine Fotos"
          : count === 1
            ? "1 Foto"
            : `${count} Fotos`,
      detail: (day: string, count: string) => `${day} · ${count}`,
      dropText: "Fotos hierher ziehen oder",
      pick: "auswählen",
      dropping: "Loslassen zum Hinzufügen",
      noFiles: "Noch keine Fotos ausgewählt.",
      files: (count: number) =>
        count === 1 ? "1 Foto ausgewählt" : `${count} Fotos ausgewählt`,
      clear: "Auswahl leeren",
      submit: "Hochladen",
      cancel: "Abbrechen",
      loading: "Veranstaltungen werden geladen …",
      loadFailed: "Die Veranstaltungen konnten nicht geladen werden.",
    },
    album: {
      breadcrumbs: "Pfad",
      description: (day: string, count: string) => `${day} · ${count}`,
      photos: "Fotos",
      shownOf: (shown: number, total: number) =>
        `${shown} von ${total} ${total === 1 ? "Foto" : "Fotos"}`,
      empty:
        "Noch keine Fotos. Ziehe Fotos hierher oder wähle sie mit „Hochladen“.",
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
      label: "Filter",
      selectAll: "Alle auswählen",
      only: "nur",
      visibility: "Sichtbarkeit",
      grouping: "Gruppieren",
      byVisibility: "Nach Sichtbarkeit",
      uploader: "Hochgeladen von",
      byUploader: "Nach Person",
      ungrouped: "Nicht gruppieren",
      reset: "Filter zurücksetzen",
      shortcut: { apple: "⌘F", other: "Strg+F" },
      suggestions: "Vorschläge",
      semester: "Semester",
      event: "Veranstaltung",
      eventDetail: (day: string) => `Veranstaltung · ${day}`,
      bySemester: "Nach Semester",
      editTag: (title: string) => `${title} ändern`,
      removeTag: (title: string) => `Filter ${title} entfernen`,
    },
    uploads: {
      prompt: "Fotos hierher ziehen",
      dropPrompt: "Zum Hochladen loslassen",
      hint: "Sie werden vor dem Hochladen verkleinert und sind zuerst intern.",
      disabledHint: "Hochladen darfst du hier nicht.",
      button: "Hochladen",
      list: "Uploads",
      waiting: "wartet",
      done: "Hochgeladen",
      unreadable:
        "Das ist kein Bild, das dein Browser lesen kann. Wähle ein JPEG-, PNG- oder WebP-Bild.",
      unsupported: "Das ist kein JPEG-, PNG- oder WebP-Bild.",
      tooLarge: "Das Bild ist zu groß.",
      unavailable: "Der Server kann gerade keine Bilder verarbeiten.",
      unknownEvent: "Diese Veranstaltung gibt es nicht mehr.",
      failed: "Das Hochladen hat nicht geklappt. Bitte versuche es erneut.",
    },
    selection: {
      label: "Auswahl",
      start: "Auswählen",
      done: "Fertig",
      none: "Noch kein Foto ausgewählt",
      count: (count: number) => `${count} ausgewählt`,
      makePublic: "Öffentlich machen",
      makeInternal: "Intern machen",
      delete: "Endgültig löschen …",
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
        count === 1
          ? "1 Foto endgültig löschen?"
          : `${count} Fotos endgültig löschen?`,
      description: "Das kann nicht rückgängig gemacht werden.",
      confirm: "Endgültig löschen",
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
      showDetails: "Infos einblenden",
      hideDetails: "Infos ausblenden",
      details: "Infos zum Foto",
      event: "Veranstaltung",
      eventValue: (title: string, day: string) => `${title}, ${day}`,
      takenAt: "Aufgenommen",
      uploadedAt: "Hochgeladen",
      uploadedBy: "Hochgeladen von",
      previous: "Vorheriges Foto",
      next: "Nächstes Foto",
      download: "Herunterladen",
      close: "Schließen",
    },
  },
});
