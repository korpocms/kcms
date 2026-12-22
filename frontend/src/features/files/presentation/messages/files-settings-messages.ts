import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Dateiablage section of the configuration: the
 * retention of the activity log, the storage usage, and the log itself.
 */
export const filesSettingsMessages = defineCatalog({
  "de-DE": {
    title: "Dateiablage",
    description:
      "Wie lange das Aktivitätsprotokoll Änderungen aufbewahrt, wie viel Speicher die Ablagen belegen, und was zuletzt gelöscht, ersetzt, verschoben oder freigegeben wurde.",
    loading: "Wird geladen …",
    loadFailed:
      "Die Einstellungen der Dateiablage konnten nicht geladen werden.",
    retention: "Aktivitätsprotokoll aufbewahren",
    retentionHint:
      "In Monaten, von 1 bis 120. Ältere Einträge werden gelöscht.",
    retentionInvalid: "Gib eine ganze Zahl von 1 bis 120 an.",
    saveFailed: "Das Speichern hat nicht geklappt. Bitte versuche es erneut.",
    save: "Speichern",
    saved: "Die Aufbewahrungsdauer ist gespeichert.",
    usage: {
      title: "Speicherbelegung",
      failed: "Die Speicherbelegung konnte nicht geladen werden.",
      free: (size: string) => `Freier Speicher: ${size}`,
    },
    activity: {
      title: "Aktivitätsprotokoll",
      failed: "Das Aktivitätsprotokoll konnte nicht geladen werden.",
      empty: "Noch keine Änderungen.",
      more: "Mehr laden",
      columns: {
        occurredAt: "Zeit",
        person: "Person",
        action: "Aktion",
        path: "Pfad",
        detail: "Details",
      },
      system: "System",
      actions: {
        delete: "Gelöscht",
        replace: "Ersetzt",
        move: "Verschoben",
        grants: "Zugriff geändert",
        revoke: "Zugriff entzogen",
      },
      files: (count: number) => (count === 1 ? "1 Datei" : `${count} Dateien`),
      directories: (count: number) => `${count} Ordner`,
      sizes: (before: string, after: string) => `${before} → ${after}`,
      to: (path: string) => `nach ${path}`,
      group: (name: string, before: string, after: string) =>
        `${name}: ${before} → ${after}`,
      deletedGroup: "Gelöschte Gruppe",
      levels: { read: "Lesen", write: "Schreiben", none: "kein Zugriff" },
    },
  },
});
