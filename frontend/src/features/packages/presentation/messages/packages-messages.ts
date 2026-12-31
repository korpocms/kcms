import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Packages feature's Updates page.
 */
export const packagesMessages = defineCatalog({
  "de-DE": {
    updates: {
      title: "Updates",
      loading: "Der Stand der Updates wird geladen …",
      loadFailed: "Der Stand der Updates konnte nicht geladen werden.",
      retry: "Erneut versuchen",
      status: {
        upToDate: "KCMS ist auf dem neuesten Stand",
        neverChecked: "Noch nicht nach Updates gesucht",
        neverCheckedText: "KCMS sucht alle sechs Stunden von selbst.",
        checkFailed: "Suche nach Updates fehlgeschlagen",
        checkFailedText: "KCMS sucht in spätestens sechs Stunden erneut.",
        development: "Die Entwicklungsversion bekommt keine Updates",
        available: (version: string): string =>
          `Version ${version} ist verfügbar`,
        availableText: {
          automatic: "KCMS installiert sie in Kürze von selbst.",
          manual: "Sie wartet, bis du sie installierst.",
        },
        waiting: (version: string): string =>
          `Version ${version} wird gleich installiert`,
        preparing: (version: string): string =>
          `Version ${version} wird installiert`,
        preparingText: "Die Website wird dabei kurz pausiert.",
        failed: (version: string): string =>
          `Update auf Version ${version} fehlgeschlagen`,
        unsuitable: (version: string): string =>
          `Version ${version} passt nicht zu diesem Server`,
        needsMinimum: (php: string): string =>
          `Sie braucht PHP ${php} oder neuer.`,
        needsConstraint: (php: string): string => `Sie braucht PHP ${php}.`,
      },
      reasons: {
        download:
          "Das Update konnte nicht heruntergeladen oder entpackt werden.",
        check:
          "Das Update hat die Prüfung vor der Installation nicht bestanden.",
        prepare: "Die Installation konnte nicht vorbereitet werden.",
        migrate: "Die Datenbank konnte nicht angepasst werden.",
        activate: "Die neue Version lief nicht fehlerfrei.",
      },
      failedAt: "Fehlgeschlagen am",
      nextAttempt: "Nächster Versuch",
      noAttempt: "Nicht von selbst",
      details: "Details",
      changes: "Änderungen ansehen",
      installation: "Installation",
      installed: "Installierte Version",
      development: "Entwicklungsversion",
      mode: "Updates installieren",
      modes: {
        automatic: "Automatisch",
        manual: "Manuell",
      },
      lastCheck: "Letzte Suche",
      lastCheckFailed: (time: string): string => `${time}, fehlgeschlagen`,
      never: "Noch nie",
      lastCompleted: "Letztes Update",
      completed: (version: string, time: string): string =>
        `Version ${version}, ${time}`,
      none: "Noch keins",
      repository: "Quellcode auf GitHub",
      licence: "Lizenz (AGPL-3.0-or-later)",
      log: "Technisches Protokoll",
    },
  },
});
