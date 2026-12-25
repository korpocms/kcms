import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of renaming, moving, and deleting in the Dateiablage.
 */
export const entryChangesMessages = defineCatalog({
  "de-DE": {
    selection: {
      label: "Auswahl",
      start: "Auswählen",
      done: "Fertig",
      none: "Noch nichts ausgewählt",
      count: (count: number) => `${count} ausgewählt`,
      move: "Verschieben …",
      delete: "Endgültig löschen …",
    },
    cancel: "Abbrechen",
    loading: "Wird geladen …",
    rename: {
      title: (name: string) => `„${name}“ umbenennen`,
      name: "Name",
      submit: "Umbenennen",
      nameMissing: "Bitte gib einen Namen an.",
      nameTaken: "Diesen Namen gibt es hier schon.",
      invalidName: "Dieser Name ist nicht erlaubt.",
    },
    move: {
      title: (what: string) => `${what} verschieben`,
      target: "Ziel",
      top: "Dateiablage",
      back: "Zurück",
      open: "Öffnen",
      folders: "Ordner",
      noFolders: "Hier gibt es keine weiteren Ordner.",
      chooseFolder: "Öffne den Ordner, in den verschoben werden soll.",
      readOnly: "In diesem Ordner darfst du nichts ändern.",
      same: "Die Auswahl liegt schon in diesem Ordner.",
      loadFailed: "Die Ordner konnten nicht geladen werden.",
      previewFailed: "Die Vorschau konnte nicht geladen werden.",
      access: "Zugriff ändert sich",
      accessUnchanged: "Der Lesezugriff bleibt gleich.",
      loses: (group: string) => `${group} verliert Lesezugriff`,
      gains: (group: string) => `${group} erhält Lesezugriff`,
      conflicts: "Gibt es dort schon",
      noConflicts: "Keine",
      onConflict: "Bei gleichem Namen",
      replace: "Ersetzen",
      replaceHint: "Ordner werden nie ersetzt.",
      keepBoth: "Beide behalten",
      keepBothHint: "Speichert mit einer Nummer im Namen.",
      submit: (target: string) => `Nach „${target}“ verschieben`,
      submitShort: "Verschieben",
      nameTaken:
        "Dort gibt es schon einen Ordner mit gleichem Namen, und Ordner werden nie ersetzt. Wähle Beide behalten.",
      intoOwnSubtree: "Ein Ordner kann nicht in sich selbst verschoben werden.",
      backup:
        "Gerade läuft eine Sicherung. Verschieben ist danach wieder möglich.",
    },
    delete: {
      title: "Endgültig löschen?",
      count: (files: number, directories: number) =>
        `${deleteCount(files, directories)} endgültig löschen?`,
      description: "Das kann nicht rückgängig gemacht werden.",
      submit: "Endgültig löschen",
      previewFailed: "Was gelöscht würde, konnte nicht geladen werden.",
      backup: "Gerade läuft eine Sicherung. Löschen ist danach wieder möglich.",
    },
    item: (count: number, single: string) =>
      count === 1 ? `„${single}“` : `${count} Einträge`,
    gone: "Das ging nicht: Ein Eintrag oder der Ordner ist nicht mehr da.",
    notPermitted: "Dafür fehlt dir der Schreibzugriff.",
    maintenance:
      "KCMS wird gerade aktualisiert. Bitte versuche es gleich noch einmal.",
    failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
  },
});

/**
 * "3 Dateien und 1 Ordner", counting the deleted directories too, leaving out a count of zero; "nichts"
 * when both are zero.
 */
function deleteCount(files: number, directories: number): string {
  const parts = [
    files === 0 ? null : files === 1 ? "1 Datei" : `${files} Dateien`,
    directories === 0
      ? null
      : directories === 1
        ? "1 Ordner"
        : `${directories} Ordner`,
  ].filter((part) => part !== null);
  return parts.length === 0 ? "Nichts" : parts.join(" und ");
}
