import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Affiliations feature.
 */
export const affiliationsMessages = defineCatalog({
  "de-DE": {
    section: {
      title: "Weitere Mitgliedschaften",
      add: "Hinzufügen",
      empty: "Noch keine weiteren Mitgliedschaften.",
      loading: "Wird geladen …",
      loadFailed: "Die weiteren Mitgliedschaften konnten nicht geladen werden.",
    },
    members: {
      title: "Unsere Mitglieder",
      empty: "Bisher gehört niemand von uns zu dieser Korporation.",
      loading: "Wird geladen …",
      loadFailed: "Die Daten konnten nicht geladen werden.",
      detail: (step: string, period: string): string => `${step} · ${period}`,
      former: (period: string): string => `ehemalig · ${period}`,
    },
    period: {
      since: (semester: string): string => `seit ${semester}`,
      range: (from: string, to: string): string => `${from} – ${to}`,
      until: (semester: string): string => `bis ${semester}`,
    },
    dialog: {
      title: "Mitgliedschaft hinzufügen",
      hint: "Eine Mitgliedschaft in einer anderen Korporation.",
      organization: "Korporation",
      organizationHint:
        "Fehlt sie? Wer das Verzeichnis verwaltet, kann sie anlegen.",
      steps: "Stationen",
      semester: "Semester",
      step: "Station",
      stepAt: (position: number): string => `Station ${position}`,
      stepSuggestions: [
        "Rezeption",
        "Burschung",
        "Philistrierung",
        "Bandverleihung",
        "Ehrenmitglied",
        "Senior",
        "Consenior",
        "Scriptor",
        "Quästor",
        "Fuchsmajor",
      ],
      note: "Bemerkung",
      addNote: "Bemerkung hinzufügen",
      addNoteTo: (step: string): string => `Bemerkung hinzufügen: ${step}`,
      removeStep: (step: string): string => `${step} entfernen`,
      addStep: "Station hinzufügen",
      missingSemester: "Bitte wähle ein Semester.",
      missingTitle: "Bitte gib die Station an.",
      titleTooLong: "Bitte höchstens 100 Zeichen.",
      noteTooLong: "Bitte höchstens 500 Zeichen.",
      choicesLoading: "Korporationen werden geladen …",
      choicesFailed: "Die Korporationen konnten nicht geladen werden.",
      missingOrganization: "Bitte wähle eine Korporation.",
      unknownOrganization:
        "Diese Korporation gibt es nicht mehr. Bitte wähle eine andere.",
      alreadyAffiliated: "Diese Mitgliedschaft ist schon eingetragen.",
      unknownMember: "Dieses Mitglied gibt es nicht mehr.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      submit: "Hinzufügen",
      cancel: "Abbrechen",
    },
    saved: "Die Mitgliedschaft ist gespeichert.",
  },
});
