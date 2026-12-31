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
        installing: (version: string): string =>
          `Version ${version} wird installiert`,
        failed: (version: string): string =>
          `Update auf Version ${version} fehlgeschlagen`,
        unsuitable: (version: string): string =>
          `Version ${version} passt nicht zu diesem Server`,
        needsMinimum: (php: string): string =>
          `Sie braucht PHP ${php} oder neuer.`,
        needsConstraint: (php: string): string => `Sie braucht PHP ${php}.`,
      },
      stages: {
        preparing: "Wird vorbereitet",
        paused: "Website kurz pausiert",
        finished: "Fertig",
      },
      stageStates: {
        done: "Erledigt",
        current: "Läuft …",
        next: "Steht noch aus",
      },
      stageTexts: {
        preparing:
          "Das Update wird vorbereitet, die Website läuft weiter. Du kannst diese Seite schließen.",
        paused:
          "Die Website ist kurz pausiert, meist nur wenige Sekunden. Du kannst diese Seite schließen.",
        finished: "Das Update ist fertig. Die Seite lädt gleich neu.",
      },
      check: "Nach Updates suchen",
      install: "Installieren",
      confirm: {
        title: (version: string): string => `Version ${version} installieren?`,
        text: "Die Website wird dabei kurz pausiert, meist nur wenige Sekunden.",
        from: "Installiert",
        to: "Neu",
        changes: "Änderungen",
        changesLink: "Auf GitHub ansehen",
        cancel: "Abbrechen",
      },
      notices: {
        busy: "KCMS ist gerade mit anderen Aufgaben beschäftigt. Versuche es gleich noch einmal.",
        checkFailed:
          "Die Suche nach Updates ist fehlgeschlagen. Versuche es später noch einmal.",
        installFailed:
          "Das Update konnte nicht gestartet werden. Versuche es später noch einmal.",
        noAnswer:
          "KCMS hat nicht rechtzeitig geantwortet. Hier siehst du den aktuellen Stand.",
        superseded:
          "Dieses Update ist nicht mehr aktuell. Hier siehst du den neuen Stand.",
        alreadyRunning: "Es läuft bereits ein Update.",
        unsuitable: "Das Update passt nicht zur PHP-Version dieses Servers.",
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
      mode: {
        title: "Updates installieren",
        unknown: "Die aktuelle Einstellung ist nicht bekannt.",
        edit: "Ändern",
        question: "Wie sollen Updates installiert werden?",
        names: {
          automatic: "Automatisch",
          manual: "Manuell",
        },
        texts: {
          automatic: "KCMS installiert neue Versionen von selbst.",
          manual:
            "Updates warten, bis du sie installierst. Das gilt auch für Sicherheitsupdates.",
        },
        installs: (version: string): string =>
          `Version ${version} wartet. Nach dem Speichern installiert KCMS sie in Kürze von selbst.`,
        retries: (version: string): string =>
          `Nach dem Speichern versucht KCMS Version ${version} von selbst erneut, außer nach drei Fehlversuchen.`,
        save: "Speichern",
        cancel: "Abbrechen",
        saved: "Die Einstellung ist gespeichert.",
        failed: "Das Speichern hat nicht geklappt. Bitte versuche es erneut.",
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
