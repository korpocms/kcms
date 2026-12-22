import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Bierfamilie feature's profile section, Werdegang
 * entries, and section on a semester's page.
 */
export const bierfamilieMessages = defineCatalog({
  "de-DE": {
    section: {
      title: "Bierfamilie",
      leibbursch: "Leibbursch",
      leibfux: "Leibfux",
      empty: "Noch kein Leibbursch und keine Leibfüchse eingetragen.",
      relation: (relation: string, date: string) =>
        `${relation} · seit ${date}`,
      edit: "Bearbeiten",
      loading: "Wird geladen …",
      loadFailed: "Die Bierfamilie konnte nicht geladen werden.",
    },
    dialog: {
      title: "Leibbursch bearbeiten",
      hint: "Deine Leibfüchse tragen dich selbst als Leibbursch ein.",
      leibbursch: "Leibbursch",
      none: "Kein Leibbursch",
      since: "Seit",
      choicesLoading: "Mitglieder werden geladen …",
      choicesFailed: "Die Mitglieder konnten nicht geladen werden.",
      unknownMember:
        "Dieses Mitglied gibt es nicht mehr. Bitte wähle ein anderes.",
      selfAsLeibbursch: "Ein Mitglied kann nicht sein eigener Leibbursch sein.",
      leibfuxAsLeibbursch:
        "Dein Leibfux – oder einer seiner Leibfüchse – kann nicht dein Leibbursch sein.",
      missingSince: "Bitte gib ein Datum an.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      cancel: "Abbrechen",
    },
    werdegang: {
      leibfux: (name: string) => `Leibfux von ${name}`,
      leibbursch: (name: string) => `Leibbursch von ${name}`,
    },
    semester: {
      title: "Neue Leibverhältnisse",
      relation: (leibbursch: string, date: string) =>
        `Leibfux von ${leibbursch} · ${date}`,
      empty: "In diesem Semester gab es keine neuen Leibverhältnisse.",
      loading: "Wird geladen …",
      loadFailed: "Die Leibverhältnisse konnten nicht geladen werden.",
    },
    saved: "Der Leibbursch ist gespeichert.",
  },
});
