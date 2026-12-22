import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Activity feature's screens.
 */
export const activityMessages = defineCatalog({
  "de-DE": {
    log: {
      title: "Protokoll",
      description: "Technische Einträge der letzten 90 Tage, neueste zuerst.",
      refresh: "Aktualisieren",
      table: "Protokolleinträge",
      time: "Zeit",
      level: "Stufe",
      channel: "Kanal",
      message: "Meldung",
      actor: "Auslöser",
      system: "System",
      levels: {
        emergency: "Notfall",
        alert: "Alarm",
        critical: "Kritisch",
        error: "Fehler",
        warning: "Warnung",
        notice: "Hinweis",
        info: "Info",
        debug: "Debug",
      },
      loading: "Wird geladen …",
      empty: "Keine Einträge für diesen Filter.",
      emptyMessage:
        "Angezeigt werden Warnungen und schwerere Einträge der letzten 7 Tage.",
      loadFailed: "Das Protokoll konnte nicht geladen werden.",
      retry: "Erneut versuchen",
      loadMore: "Ältere laden",
      loadMoreFailed: "Ältere Einträge konnten nicht geladen werden.",
      loaded: (count: number, shown: string): string =>
        `${shown} ${count === 1 ? "Eintrag" : "Einträge"} geladen`,
    },
  },
});
