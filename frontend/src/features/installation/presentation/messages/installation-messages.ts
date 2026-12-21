import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Installation feature's screens.
 */
export const installationMessages = defineCatalog({
  "de-DE": {
    code: {
      title: "KCMS einrichten",
      description:
        "Schritt 1 von 4. Gib den Einrichtungscode ein. Er steht in der Datei kcms-setup-code.php im Hauptverzeichnis deiner Website. Lade sie per FTP herunter oder öffne sie in der Dateiverwaltung deines Hosters; der Code steht in der Zeile mit return.",
      code: "Einrichtungscode",
      hint: "Zum Beispiel ABCD-EFGH-JKMN. Groß- und Kleinschreibung, Leerzeichen und Bindestriche spielen keine Rolle.",
      submit: "Weiter",
      missing: "Bitte gib den Einrichtungscode ein.",
      wrongCode:
        "Der Code stimmt nicht. Bitte prüfe ihn in der Datei kcms-setup-code.php und versuche es erneut.",
      throttled: (retryAfterSeconds: number): string =>
        `Zu viele falsche Codes. Bitte versuche es ${waitingTime(retryAfterSeconds)} erneut.`,
      claimLost:
        "Deine Freigabe für die Einrichtung ist nicht mehr gültig, etwa weil die Datei kcms-setup-code.php neu geschrieben wurde. Bitte gib den Code erneut ein.",
      failed:
        "Der Code konnte gerade nicht geprüft werden. Bitte versuche es später erneut.",
    },
    inProgress: {
      title: "Die Einrichtung läuft gerade",
      message:
        "Jemand richtet KCMS gerade in einem anderen Browser ein. Sobald die Einrichtung abgeschlossen ist, kannst du dich hier anmelden.",
    },
    database: {
      title: "Datenbank verbinden",
      description:
        "Schritt 2 von 4. Gib die Zugangsdaten der MariaDB- oder MySQL-Datenbank ein. Du findest sie in der Verwaltung deines Hosters.",
      host: "Server",
      port: "Port",
      portHint: "Meist 3306.",
      name: "Name der Datenbank",
      user: "Benutzername",
      password: "Passwort",
      submit: "Verbindung prüfen",
      hostMissing: "Bitte gib den Server der Datenbank ein.",
      portInvalid: "Bitte gib eine Zahl von 1 bis 65535 ein.",
      nameMissing: "Bitte gib den Namen der Datenbank ein.",
      userMissing: "Bitte gib den Benutzernamen ein.",
      connectionFailed:
        "Mit diesen Angaben ist keine Verbindung zur Datenbank möglich. Bitte prüfe Server, Port, Name, Benutzername und Passwort.",
      privilegeMissing:
        "Dieser Benutzer darf in der Datenbank keine Tabellen anlegen oder ändern. KCMS braucht volle Rechte auf diese Datenbank: Tabellen anlegen, ändern und löschen, auch mit Fremdschlüsseln. Bei manchen Hostern gibt es für eine Datenbank mehrere Benutzer – wähle den mit vollen Rechten.",
      failed:
        "Die Verbindung konnte gerade nicht geprüft werden. Bitte versuche es später erneut.",
    },
    migrate: {
      title: "Datenbank einrichten",
      description:
        "Schritt 3 von 4. Die Verbindung zur Datenbank steht. KCMS legt jetzt seine Tabellen an.",
      submit: "Tabellen anlegen",
      running: "Die Tabellen werden angelegt. Das kann einen Moment dauern.",
      failed:
        "Die Tabellen konnten nicht angelegt werden. Bitte versuche es erneut.",
    },
    administrator: {
      title: "Administrator anlegen",
      description:
        "Schritt 4 von 4. Lege das erste Konto an. Es darf alles in KCMS.",
      migrated: "Die Datenbank ist eingerichtet.",
      email: "E-Mail-Adresse",
      displayName: "Name",
      displayNameHint: "So sehen dich andere Mitglieder.",
      password: "Passwort",
      passwordHint: "12 bis 128 Zeichen.",
      passwordConfirmation: "Passwort wiederholen",
      submit: "Administrator anlegen",
      emailMissing: "Bitte gib deine E-Mail-Adresse ein.",
      emailInvalid: "Bitte gib eine E-Mail-Adresse wie anna@example.org ein.",
      displayNameMissing: "Bitte gib deinen Namen ein.",
      displayNameTooLong: "Der Name darf höchstens 100 Zeichen haben.",
      passwordTooShort: "Das Passwort braucht mindestens 12 Zeichen.",
      passwordTooLong: "Das Passwort darf höchstens 128 Zeichen haben.",
      confirmationMismatch: "Die Passwörter stimmen nicht überein.",
      rejected:
        "Das Konto wurde nicht angelegt. Bitte prüfe die E-Mail-Adresse und den Namen und versuche es erneut.",
      failed:
        "Das Konto konnte gerade nicht angelegt werden. Bitte versuche es später erneut.",
    },
    done: {
      title: "KCMS ist eingerichtet",
      message:
        "Die Einrichtung ist abgeschlossen, und die Datei kcms-setup-code.php ist gelöscht. Melde dich jetzt mit deinem Administratorkonto an.",
      login: "Zur Anmeldung",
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
