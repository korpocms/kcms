import { defineCatalog } from "../../../../core/i18n/public-api/catalog";
import { timeWords } from "../../../../core/i18n/public-api/time-text";

/**
 * The texts of the Chargieren feature's screens.
 */
export const chargierenMessages = defineCatalog({
  "de-DE": {
    common: {
      loading: "Wird geladen …",
      loadFailed: "Die Daten konnten nicht geladen werden.",
      saved: "Gespeichert.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      unknownDate: "Diesen Chargiertermin gibt es nicht mehr.",
      save: "Speichern",
      create: "Erstellen",
      cancel: "Abbrechen",
      edit: "Bearbeiten",
      delete: "Löschen",
    },
    time: timeWords["de-DE"],
    page: {
      back: "Veranstaltungen",
      details: "Chargiertermin",
      when: "Wann",
      host: "Gastgeber",
      location: "Ort",
      dressCode: "Dresscode",
      cancelledBadge: "abgesagt",
      cancelledNotice:
        "Abgesagt. Der Termin und seine Chargenabordnung bleiben sichtbar.",
      actions: (name: string): string => `Aktionen für ${name}`,
    },
    visits: {
      title: "Unsere Besuche",
      empty: "Bisher kein Chargiertermin bei dieser Korporation.",
      participants: (count: number): string =>
        count === 0
          ? "Keine Chargierten"
          : count === 1
            ? "1 Chargierter"
            : `${count} Chargierte`,
    },
    participants: {
      label: "Chargenabordnung",
      title: (count: number): string =>
        count === 0 ? "Chargenabordnung" : `Chargenabordnung (${count})`,
      empty: "Noch niemand angemeldet.",
      you: "Du",
      signUp: "Ich chargiere mit",
      signOff: "Abmelden",
      closed:
        "Der Termin ist abgesagt. Neue Anmeldungen sind nicht mehr möglich.",
      remove: (name: string): string => `${name} entfernen`,
      add: "Hinzufügen",
      addTitle: "Chargierte hinzufügen",
      addCount: (count: number): string =>
        count === 0 ? "Hinzufügen" : `${count} hinzufügen`,
      search: "Name suchen",
      members: "Mitglieder",
      alreadyIn: "schon dabei",
      nobodyFound: "Niemand gefunden.",
      membersFailed: "Die Mitglieder konnten nicht geladen werden.",
      nowCancelled:
        "Der Termin wurde inzwischen abgesagt. Es wurde niemand hinzugefügt.",
      noMember:
        "Mit deinem Konto ist kein Mitglied verknüpft. Deshalb kannst du dich nicht anmelden.",
      unknownMember:
        "Eine der gewählten Personen gibt es nicht mehr oder sie ist ausgetreten. Es wurde niemand hinzugefügt.",
    },
    list: {
      filter: "Anzeigen",
      all: "Alle Termine",
      eventsOnly: "Nur Veranstaltungen",
      datesOnly: "Nur Chargiertermine",
      empty: "Keine Chargiertermine.",
      loadFailed: "Die Chargiertermine konnten nicht geladen werden.",
      takesPart: "du chargierst mit",
      tookPart: "du warst dabei",
      nobody: "noch niemand",
      participants: (count: number): string =>
        count === 1 ? "1 Chargierter" : `${count} Chargierte`,
    },
    panel: {
      close: "Schließen",
      openPage: "Seite öffnen",
    },
    editor: {
      newTitle: "Neuer Chargiertermin",
      editTitle: "Chargiertermin bearbeiten",
      name: "Name",
      nameMissing: "Bitte gib einen Namen an.",
      host: "Gastgeber (optional)",
      hostHint:
        "Aus dem Korporationsverzeichnis. Leer lassen, wenn es keinen gibt, etwa bei der KV\u2011VV.",
      hostsFailed: "Die Korporationen konnten nicht geladen werden.",
      hostUnknown: "Diese Korporation gibt es nicht mehr.",
      date: "Datum",
      dateInvalid: "Bitte gib ein vollständiges Datum an.",
      startsAt: "Beginn (optional)",
      startsAtHint: "Ohne Beginn gilt der Termin als ganztägig.",
      startsAtInvalid: "Bitte gib eine Uhrzeit wie 19:30 an.",
      location: "Ort (optional)",
      dressCode: "Dresscode (optional)",
      dressCodes: [
        "Vollwichs",
        "Vollcouleur",
        "Kleines Couleur",
        "Zivil mit Band",
        "Zivil",
        "Festlich",
      ],
      cancelled: "Termin abgesagt",
      cancelledHint:
        "Der Termin bleibt sichtbar. Im Kalender der Chargierten steht „Abgesagt:“ vor dem Namen.",
      deleteTitle: "Chargiertermin löschen?",
      deleteDescription: (name: string): string =>
        `„${name}“ wird mit seiner Chargenabordnung gelöscht. Das lässt sich nicht rückgängig machen. Um ihn sichtbar abzusagen, bearbeite ihn stattdessen.`,
    },
  },
});
