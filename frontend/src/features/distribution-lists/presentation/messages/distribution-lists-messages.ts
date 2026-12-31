import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

const members = (count: number) =>
  count === 1 ? "1 Mitglied" : `${count} Mitglieder`;

/**
 * The texts of the DistributionLists feature.
 */
export const distributionListsMessages = defineCatalog({
  "de-DE": {
    profile: {
      title: "Verteiler",
      loading: "Verteiler werden geladen …",
      loadFailed: "Die Verteiler konnten nicht geladen werden.",
      saved: "Gespeichert.",
      standing: {
        "own-on": "Du bist auf diesem Verteiler.",
        "own-off": "Du bist nicht auf diesem Verteiler.",
        "own-on-by-hand":
          "Du bist auf diesem Verteiler. Er wird von der Verwaltung gepflegt.",
        "own-off-by-hand":
          "Du bist nicht auf diesem Verteiler. Er wird von der Verwaltung gepflegt.",
        "other-on": "Ist auf diesem Verteiler.",
        "other-off": "Ist nicht auf diesem Verteiler.",
        "other-on-by-hand":
          "Ist auf diesem Verteiler. Er wird von der Verwaltung gepflegt.",
        "other-off-by-hand":
          "Ist nicht auf diesem Verteiler. Er wird von der Verwaltung gepflegt.",
      },
      notices: {
        outdated:
          "Diesen Verteiler kannst du nicht mehr selbst ändern. Hier siehst du den aktuellen Stand.",
        failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      },
    },
    manage: {
      title: "Verteiler",
      description:
        "Listen von Personen für Rundbriefe. Wer auf einem Verteiler steht, folgt aus seinen Regeln.",
      create: "Verteiler anlegen",
      list: "Verteiler",
      loading: "Verteiler werden geladen …",
      loadFailed: "Die Verteiler konnten nicht geladen werden.",
      emptyTitle: "Noch keine Verteiler",
      emptyMessage: {
        manage:
          "Lege den ersten Verteiler an, zum Beispiel für die Bierkasse oder die Post der Aktivitas.",
        view: "Sobald jemand einen Verteiler anlegt, erscheint er hier.",
      },
      count: (count: number) => `${count} Verteiler`,
      columns: {
        name: "Name",
        description: "Beschreibung",
        members: "Mitglieder",
      },
      hidden: "Verborgen",
      emptyValue: "–",
      record: "Verteiler",
      recordLoading: "Verteiler wird geladen …",
      recordFailed: "Der Verteiler konnte nicht geladen werden.",
      unknownRecord: "Diesen Verteiler gibt es nicht mehr.",
      members,
      actions: (name: string) => `Aktionen für ${name}`,
      close: "Schließen",
      edit: "Bearbeiten",
      delete: "Löschen",
      save: "Speichern",
      cancel: "Abbrechen",
      saved: "Gespeichert.",
      deleted: "Gelöscht.",
      settings: {
        title: "Einstellungen",
        name: "Name",
        description: "Beschreibung",
        profile: "Im Profil",
        profileValues: { shown: "Sichtbar", hidden: "Verborgen" },
      },
      rules: {
        title: "Regeln nach Status",
        none: "Es gibt noch keine Mitgliedsstatus.",
        labels: {
          always: "Immer",
          opt_out: "Abmeldbar",
          opt_in: "Anmeldbar",
          by_hand: "Von Hand",
          never: "Nie",
        },
      },
      positionRules: {
        title: "Zusätzliche Regeln nach Amt",
        description:
          "Gelten zusätzlich zum Status für alle, die das Amt gerade innehaben. Von mehreren Regeln zählt die festeste.",
        none: "Kein Amt hat eine eigene Regel.",
        add: "Regel für ein Amt hinzufügen",
        position: "Amt",
        rule: "Regel",
        remove: (position: string) => `Regel für ${position} entfernen`,
      },
      memberList: {
        title: "Mitglieder",
        none: "Niemand ist auf diesem Verteiler.",
        noneAnd: (reason: string) =>
          `Niemand ist auf diesem Verteiler. ${reason}`,
        more: "Weitere anzeigen",
        detail: (status: string, reason: string) => `${status} · ${reason}`,
        reasons: {
          status: (name: string) => `Status ${name}`,
          position: (name: string) => `Amt ${name}`,
          own_choice: "Selbst angemeldet",
          by_hand: "Von Hand hinzugefügt",
        },
        add: "Hinzufügen",
        remove: "Entfernen",
        closed: {
          "no-rule":
            "Von Hand hinzufügen geht nur, wenn ein Status oder Amt die Regel „Von Hand“ hat.",
          "nobody-with-rule":
            "Von Hand hinzufügen geht gerade nicht, weil für niemanden die Regel „Von Hand“ gilt.",
          "nobody-left":
            "Alle, die von Hand hinzugefügt werden können, sind schon auf diesem Verteiler.",
        },
      },
      editors: {
        create: "Verteiler anlegen",
        settings: "Einstellungen bearbeiten",
        rules: (name: string) => `Regeln für ${name}`,
        rulesHint:
          "Immer: alle. Abmeldbar: alle, die sich nicht abgemeldet haben. Anmeldbar: nur wer sich angemeldet hat. Von Hand: nur wer von Hand hinzugefügt wurde. Nie: niemand. Treffen auf jemanden mehrere Regeln zu, durch den Status und durch Ämter, zählt die festeste in dieser Reihenfolge.",
      },
      adding: {
        title: "Mitglieder hinzufügen",
        search: "Name suchen",
        members: "Mitglieder",
        nobodyFound: "Niemand gefunden.",
        submit: (count: number) =>
          count === 0 ? "Hinzufügen" : `${count} hinzufügen`,
      },
      fields: {
        name: "Name",
        description: "Beschreibung",
        descriptionHint:
          "Eine Zeile, die Mitgliedern im Profil sagt, was sie bekommen.",
        hidden: "Im Profil verbergen",
        hiddenHint:
          "Mitglieder sehen den Verteiler nicht in ihrem Profil. Rundbriefe können trotzdem an ihn gehen.",
      },
      problems: {
        missing: "Bitte ausfüllen.",
        nameTaken: "So heißt schon ein anderer Verteiler.",
        nameLong: "Höchstens 100 Zeichen.",
        descriptionLong: "Höchstens 200 Zeichen.",
      },
      deleteTitle: "Verteiler löschen?",
      deleteConsequence: (name: string, count: number) =>
        `„${name}“ hat ${members(count)}. Mit dem Verteiler wird auch gelöscht, wer sich an- oder abgemeldet hat und wer von Hand hinzugefügt wurde. Das lässt sich nicht rückgängig machen.`,
      notices: {
        gone: "Diesen Verteiler gibt es nicht mehr.",
        "not-by-hand":
          "Die Regeln haben sich inzwischen geändert, und nicht mehr alle können von Hand hinzugefügt oder entfernt werden. Hier siehst du den aktuellen Stand.",
        "unknown-member":
          "Eine der Personen gibt es nicht mehr oder sie ist ausgetreten. Hier siehst du den aktuellen Stand.",
        failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      },
    },
  },
});
