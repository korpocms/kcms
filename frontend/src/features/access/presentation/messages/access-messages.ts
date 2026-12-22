import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Access feature's screens.
 */
export const accessMessages = defineCatalog({
  "de-DE": {
    login: {
      title: "Anmelden",
      description:
        "Melde dich mit deiner E-Mail-Adresse und deinem Passwort an.",
      email: "E-Mail-Adresse",
      password: "Passwort",
      submit: "Anmelden",
      emailMissing: "Bitte gib deine E-Mail-Adresse ein.",
      passwordMissing: "Bitte gib dein Passwort ein.",
      invalidCredentials:
        "E-Mail-Adresse oder Passwort stimmen nicht. Bitte prüfe beides und versuche es erneut.",
      throttled: (retryAfterSeconds: number): string =>
        `Zu viele fehlgeschlagene Anmeldungen. Bitte versuche es ${waitingTime(retryAfterSeconds)} erneut.`,
      failed:
        "Die Anmeldung hat gerade nicht geklappt. Bitte versuche es später erneut.",
      register: "Registrieren",
    },
    users: {
      title: "Benutzer",
      description:
        "Wer sich anmelden kann, wer Administrator ist und welche Rechte jemand über Gruppen hat.",
      list: "Benutzer",
      empty: "Noch keine Benutzer.",
      loading: "Wird geladen …",
      loadFailed:
        "Die Benutzer konnten nicht geladen werden. Bitte lade die Seite neu.",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage: "Wähle links einen Benutzer.",
      administrator: "Administrator",
      blocked: "Gesperrt",
      noPassword: "Noch ohne Passwort",
      active: "Aktiv",
      filter: "Filter",
      resetFilter: "Filter zurücksetzen",
      standing: "Stand",
      allStandings: "Alle",
      administrators: "Administratoren",
      groups: "Gruppen",
      noGroups: "In keiner Gruppe.",
      permissions: "Rechte",
      noPermissions: "Keine Rechte.",
      cancel: "Abbrechen",
      dangerZone: "Gefahrenbereich",
      changes: {
        "administrator-granted": {
          title: "Administratorrechte vergeben",
          hint: "Hat danach alle Rechte, unabhängig von den Gruppen.",
          question: "Administratorrechte vergeben?",
          description: (name: string): string =>
            `${name} hat danach alle Rechte, unabhängig von den Gruppen.`,
          action: "Vergeben",
        },
        "administrator-revoked": {
          title: "Administratorrechte entziehen",
          hint: "Hat danach nur noch die Rechte der eigenen Gruppen.",
          question: "Administratorrechte entziehen?",
          description: (name: string): string =>
            `${name} hat danach nur noch die Rechte der eigenen Gruppen.`,
          action: "Entziehen",
        },
        blocked: {
          title: "Konto sperren",
          hint: "Kann sich danach nicht mehr anmelden, bis jemand das Konto entsperrt.",
          question: "Konto sperren?",
          description: (name: string): string =>
            `${name} kann sich danach nicht mehr anmelden, bis jemand das Konto entsperrt.`,
          action: "Sperren",
        },
        unblocked: {
          title: "Konto entsperren",
          hint: "Kann sich danach wieder anmelden.",
          question: "Konto entsperren?",
          description: (name: string): string =>
            `${name} kann sich danach wieder anmelden.`,
          action: "Entsperren",
        },
      },
      administratorGranted: (name: string): string =>
        `${name} ist jetzt Administrator.`,
      administratorRevoked: (name: string): string =>
        `${name} ist kein Administrator mehr.`,
      blockedDone: (name: string): string => `${name} ist gesperrt.`,
      unblockedDone: (name: string): string => `${name} ist entsperrt.`,
      ownAccount:
        "Dein eigenes Konto kann nur ein anderer Administrator sperren oder ihm die Administratorrechte entziehen.",
      lastAdministrator:
        "Das geht nicht: Es muss immer ein aktiver Administrator bleiben.",
      refused: "Das ging nicht: Den Benutzer gibt es nicht mehr.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
    },
    groupPermissions: {
      section: "Zusätzliche Rechte",
      none: "Keine zusätzlichen Rechte.",
      edit: "Bearbeiten",
      title: (name: string): string => `Rechte: ${name}`,
      sources: {
        members: "Mitglieder",
        semesters: "Semester",
        registration: "Registrierung",
        kartellverband: "Kartellverband",
        bierfamilie: "Bierfamilie",
        notfallkontakte: "Notfallkontakte",
        access: "Konten",
      },
      loading: "Wird geladen …",
      loadFailed:
        "Die Rechte konnten nicht geladen werden. Bitte versuche es erneut.",
      save: "Speichern",
      cancel: "Abbrechen",
      saved: (name: string): string =>
        `Die Rechte von ${name} sind gespeichert.`,
      includedIn: (description: string, label: string): string =>
        `${description} Enthalten in „${label}“.`,
      unknownPermission:
        "Ein Recht gibt es nicht mehr. Die Liste ist neu geladen, bitte prüfe sie und speichere erneut.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
    },
  },
});

/**
 * When the next attempt is accepted, rounded up to whole minutes from one
 * minute on, as the delay grows up to 15 minutes (ADR 030).
 */
function waitingTime(seconds: number): string {
  if (seconds < 60) {
    return seconds === 1 ? "in einer Sekunde" : `in ${seconds} Sekunden`;
  }
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "in einer Minute" : `in ${minutes} Minuten`;
}
