import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the side panel of a directory and of its access editor.
 */
export const directoryInfoMessages = defineCatalog({
  "de-DE": {
    inParent: (parent: string) => `Ordner in ${parent}`,
    root: "Ablage",
    close: "Schließen",
    loading: "Wird geladen …",
    loadFailed: "Die Ordnerinfo konnte nicht geladen werden.",
    access: {
      title: "Zugriff",
      edit: "Bearbeiten",
      empty: "Noch hat keine Funktion und kein Status Zugriff.",
      note: (parent: string) =>
        `Gilt für alle Dateien in diesem Ordner. Wer hier liest, muss auch „${parent}“ lesen dürfen.`,
      rootNote: "Gilt für alle Dateien in dieser Ablage.",
      read: "Lesen",
      write: "Schreiben",
      detail: (kind: string, level: string) => `${kind} · ${level}`,
      archivedDetail: (kind: string, level: string) =>
        `${kind} · archiviert · ${level}`,
      archivedKind: (kind: string) => `${kind} · archiviert`,
      stale: "Gelöschte Gruppe",
    },
    details: {
      title: "Details",
      contents: "Inhalt",
      updated: "Geändert",
      created: "Erstellt",
      summary: (
        fileCount: number,
        files: string,
        directories: string,
        size: string,
      ) =>
        `${files} ${fileCount === 1 ? "Datei" : "Dateien"}, ${directories} Ordner · ${size}`,
      by: (date: string, name: string) => `${date} von ${name}`,
    },
    editor: {
      title: (name: string) => `Zugriff auf ${name}`,
      granted: "Zugriff",
      actions: (name: string) => `Zugriff von ${name} ändern`,
      remove: "Entfernen",
      search: "Funktion oder Status suchen",
      results: "Suchergebnisse",
      add: "Hinzufügen",
      noResults: "Keine passende Funktion und kein passender Status.",
      searching: "Wird gesucht …",
      searchFailed: "Die Suche hat nicht geklappt.",
      save: "Speichern",
      cancel: "Abbrechen",
      unknownGroup:
        "Eine Funktion oder ein Status existiert nicht mehr. Bitte entferne sie.",
      gone: "Diesen Ordner gibt es nicht mehr.",
      maintenance:
        "KCMS wird gerade aktualisiert. Bitte versuche es gleich noch einmal.",
      failed: "Das Speichern hat nicht geklappt. Bitte versuche es erneut.",
    },
  },
});
