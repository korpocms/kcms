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
