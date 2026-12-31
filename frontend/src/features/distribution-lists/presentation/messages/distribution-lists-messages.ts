import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

const members = (count: number) =>
  count === 1 ? "1 Mitglied" : `${count} Mitglieder`;

/**
 * The texts of the DistributionLists feature.
 */
export const distributionListsMessages = defineCatalog({
  "de-DE": {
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
      editors: {
        create: "Verteiler anlegen",
        settings: "Einstellungen bearbeiten",
        rules: (name: string) => `Regeln für ${name}`,
        rulesHint:
          "Immer: alle mit dem Status. Abmeldbar: alle, die sich nicht abgemeldet haben. Anmeldbar: nur wer sich angemeldet hat. Von Hand: nur wer von Hand hinzugefügt wurde. Nie: niemand.",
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
        failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      },
    },
  },
});
