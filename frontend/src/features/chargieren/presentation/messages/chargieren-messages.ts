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
