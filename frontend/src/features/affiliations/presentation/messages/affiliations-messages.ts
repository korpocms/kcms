import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Affiliations feature.
 */
export const affiliationsMessages = defineCatalog({
  "de-DE": {
    section: {
      title: "Weitere Mitgliedschaften",
      add: "Hinzufügen",
      edit: "Bearbeiten",
      former: "ehemalig",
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
      newTitle: "Mitgliedschaft hinzufügen",
      newHint: "Eine Mitgliedschaft in einer anderen Korporation.",
      editTitle: "Mitgliedschaft bearbeiten",
      editHint: "Stationen werden beim Speichern nach Semester sortiert.",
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
      ended: "Mitgliedschaft ist beendet",
      endedIn: "Beendet im",
      stepAfterEnd:
        "Mindestens eine Station liegt nach diesem Semester. Bitte prüfe beides.",
      choicesLoading: "Korporationen werden geladen …",
      choicesFailed: "Die Korporationen konnten nicht geladen werden.",
      missingOrganization: "Bitte wähle eine Korporation.",
      unknownOrganization:
        "Diese Korporation gibt es nicht mehr. Bitte wähle eine andere.",
      alreadyAffiliated: "Diese Mitgliedschaft ist schon eingetragen.",
      unknownAffiliation: "Diese Mitgliedschaft gibt es nicht mehr.",
      unknownMember: "Dieses Mitglied gibt es nicht mehr.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      add: "Hinzufügen",
      save: "Speichern",
      delete: "Löschen",
      cancel: "Abbrechen",
    },
    removal: {
      title: "Mitgliedschaft löschen?",
      description: (organization: string): string =>
        `Die Mitgliedschaft „${organization}“ wird mit ihren Stationen gelöscht. Das lässt sich nicht rückgängig machen.`,
      confirm: "Löschen",
      cancel: "Abbrechen",
    },
    saved: "Die Mitgliedschaft ist gespeichert.",
    removed: "Die Mitgliedschaft ist gelöscht.",
  },
});
