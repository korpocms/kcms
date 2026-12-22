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
      deletedUser: "Gelöschter Benutzer",
      minLevel: "Stufe ab",
      allChannels: "Alle Kanäle",
      from: "Von",
      to: "Bis",
      correlation: "Korrelations-ID",
      correlationMalformed: "32 Zeichen aus 0–9 und a–f",
      reset: "Zurücksetzen",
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
      emptyMessage: "Ändere den Filter oder setze ihn zurück.",
      loadFailed: "Das Protokoll konnte nicht geladen werden.",
      retry: "Erneut versuchen",
      loadMore: "Ältere laden",
      loadMoreFailed: "Ältere Einträge konnten nicht geladen werden.",
      namesUnavailable:
        "Namen konnten nicht geladen werden; Benutzer werden mit ihrer ID gezeigt.",
      details: "Details",
      detail: {
        correlation: "Korrelation",
        showRequest: "Ganze Anfrage zeigen",
        actor: "Auslöser",
        event: "Ereignis",
        params: "Parameter",
        expiresAt: "Läuft ab",
        context: "Kontext",
        copyJson: "JSON kopieren",
        copied: "Kopiert",
        copyFailed: "Kopieren nicht möglich",
      },
      loaded: (count: number, shown: string): string =>
        `${shown} ${count === 1 ? "Eintrag" : "Einträge"} geladen`,
    },
  },
});
