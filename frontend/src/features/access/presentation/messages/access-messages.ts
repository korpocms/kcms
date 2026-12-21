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
      list: "Benutzer",
      empty: "Noch keine Benutzer.",
      loading: "Wird geladen …",
      loadFailed: "Die Benutzer konnten nicht geladen werden.",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage: "Wähle links einen Benutzer.",
      administrator: "Administrator",
      blocked: "Gesperrt",
      noPassword: "Noch ohne Passwort",
      active: "Aktiv",
      administratorYes: "Ist Administrator und hat alle Rechte.",
      administratorNo: "Ist kein Administrator.",
      blockedYes: "Ist gesperrt und kann sich nicht anmelden.",
      blockedNo: "Ist nicht gesperrt.",
      groups: "Gruppen",
      noGroups: "In keiner Gruppe.",
      permissions: "Rechte",
      noPermissions: "Keine Rechte.",
      grantAdministrator: "Zum Administrator machen",
      revokeAdministrator: "Administrator entziehen",
      block: "Sperren",
      unblock: "Entsperren",
      saved: "Gespeichert.",
      lastAdministrator:
        "Das geht nicht: Es muss immer ein aktiver Administrator bleiben.",
      refused: "Das ging nicht: Den Benutzer gibt es nicht mehr.",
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
