import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Files feature's screens (Dateiablage).
 */
export const filesMessages = defineCatalog({
  "de-DE": {
    title: "Dateiablage",
    path: "Pfad",
    loading: "Wird geladen …",
    loadFailed: "Die Dateiablage konnte nicht geladen werden.",
    contents: (name: string) => `Inhalt von ${name}`,
    columns: {
      name: "Name",
      updatedAt: "Geändert",
      updatedBy: "Von",
      size: "Größe",
      actions: "Aktionen",
    },
    folder: "Ordner",
    file: "Datei",
    noSize: "—",
    size: {
      bytes: (value: string) => `${value} B`,
      kilobytes: (value: string) => `${value} KB`,
      megabytes: (value: string) => `${value} MB`,
      gigabytes: (value: string) => `${value} GB`,
    },
    rowActions: (name: string) => `Aktionen für ${name}`,
    open: "Öffnen",
    openInBrowser: "Im Browser öffnen",
    download: "Herunterladen",
    roots: {
      emptyTitle: "Keine Ablage",
      emptyMessage: "Du hast noch keinen Zugriff auf eine Ablage.",
      create: "Neue Ablage",
      createTitle: "Neue Ablage",
    },
    directory: {
      emptyTitle: "Dieser Ordner ist leer",
      emptyMessage: "Lade Dateien hoch oder lege einen Ordner an.",
      emptyReadOnlyMessage: "Hier liegen noch keine Dateien.",
      create: "Neuer Ordner",
      createTitle: "Neuer Ordner",
      readOnly: "Nur Lesezugriff. Hochladen und Ändern ist hier nicht möglich.",
    },
    upload: {
      button: "Hochladen",
      prompt: "Dateien hierher ziehen",
      dropPrompt: "Zum Hochladen loslassen",
      limit: (megabytes: string) => `max. ${megabytes} MB pro Datei`,
      list: "Uploads",
      done: "Hochgeladen",
      nameTaken: "Eine Datei mit diesem Namen gibt es hier schon.",
      tooLarge: (megabytes: string) =>
        `Die Datei ist größer als ${megabytes} MB.`,
      invalidName: "Dieser Dateiname ist nicht erlaubt.",
      noSpace: "Der Speicherplatz reicht für diese Datei nicht aus.",
      gone: "Diesen Ordner gibt es nicht mehr.",
      maintenance:
        "KCMS wird gerade aktualisiert. Bitte versuche es gleich noch einmal.",
      failed: "Das Hochladen hat nicht geklappt. Bitte versuche es erneut.",
    },
    form: {
      name: "Name",
      nameMissing: "Bitte gib einen Namen an.",
      nameTaken: "Diesen Namen gibt es hier schon.",
      invalidName: "Dieser Name ist nicht erlaubt.",
      create: "Anlegen",
      cancel: "Abbrechen",
      refused: "Das ging nicht: Den Ordner gibt es nicht mehr.",
      maintenance:
        "KCMS wird gerade aktualisiert. Bitte versuche es gleich noch einmal.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
    },
  },
});
