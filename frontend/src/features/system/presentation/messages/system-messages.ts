import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the System feature's sections.
 */
export const systemMessages = defineCatalog({
  "de-DE": {
    mail: {
      title: "E-Mail-Versand",
      description:
        "Über diesen Mailserver verschickt KCMS alle E-Mails, etwa Einladungen und Links zum Zurücksetzen des Passworts.",
      loading: "Die E-Mail-Einstellungen werden geladen …",
      loadFailed: "Die E-Mail-Einstellungen konnten nicht geladen werden.",
      unconfigured:
        "Es ist noch kein Mailserver eingerichtet. Bis dahin verschickt KCMS keine E-Mails.",
      host: "Server",
      hostHint: "Der Name des SMTP-Servers deines E-Mail-Anbieters.",
      hostInvalid: "Gib den Namen oder die IP-Adresse des Servers an.",
      port: "Port",
      portHint: "Meist 587 mit STARTTLS oder 465 mit TLS.",
      portInvalid: "Der Port ist eine Zahl von 1 bis 65535.",
      encryption: "Verschlüsselung",
      encryptionNone: "Keine",
      encryptionStartTls: "STARTTLS",
      encryptionTls: "TLS",
      username: "Benutzername",
      usernameHint: "Leer lassen, wenn der Server keine Anmeldung verlangt.",
      usernameInvalid: "Der Benutzername wurde abgelehnt.",
      password: "Passwort",
      passwordStored:
        "Ein Passwort ist gespeichert. Leer lassen, um es zu behalten.",
      passwordNone: "Es ist kein Passwort gespeichert.",
      passwordInvalid: "Das Passwort wurde abgelehnt.",
      passwordRemoving:
        "Das gespeicherte Passwort wird beim Speichern entfernt.",
      removePassword: "Passwort entfernen",
      keepPassword: "Passwort behalten",
      senderAddress: "Absenderadresse",
      senderAddressHint:
        "Von dieser Adresse kommen alle E-Mails. Der Server muss für sie senden dürfen.",
      senderAddressInvalid: "Gib eine gültige E-Mail-Adresse an.",
      batchSize: "Empfänger pro E-Mail",
      batchSizeHint:
        "Wie viele Empfänger eine E-Mail an viele Personen höchstens hat. Viele Anbieter erlauben 50 bis 100.",
      batchSizeInvalid: "Gib eine Zahl von 1 bis 500 ein.",
      headers: "Zusätzliche Kopfzeilen",
      headersDescription:
        "Kommen in jede E-Mail, etwa BIMI-Selector. Damit ein Logo neben der E-Mail erscheint, braucht die Domain außerdem SPF, DKIM, DMARC und einen BIMI-Eintrag im DNS.",
      headersEmpty: "Keine zusätzlichen Kopfzeilen.",
      headerName: (number: number): string => `Name der Kopfzeile ${number}`,
      headerValue: (number: number): string => `Wert der Kopfzeile ${number}`,
      removeHeader: (number: number): string => `Kopfzeile ${number} entfernen`,
      addHeader: "Kopfzeile hinzufügen",
      headerNameInvalid:
        "Nur Buchstaben, Ziffern und Bindestriche, höchstens 64 Zeichen.",
      headerNameReserved:
        "Diese Kopfzeile setzt KCMS selbst, etwa From oder Subject.",
      headerNameDuplicate: "Diese Kopfzeile steht schon weiter oben.",
      headerValueInvalid:
        "Eine Zeile ohne Zeilenumbruch, höchstens 998 Zeichen.",
      headersTooMany: "Höchstens 20 zusätzliche Kopfzeilen.",
      rejected: "Bitte prüfe die markierten Angaben.",
      saveFailed: "Das Speichern hat nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      saved: "Die E-Mail-Einstellungen sind gespeichert.",
      sendTest: "Testmail senden",
      testNeedsServer: "Richte zuerst einen Mailserver ein.",
      testNeedsSave: "Speichere zuerst deine Änderungen.",
      testSent: (recipient: string): string =>
        `Die Testmail wurde an ${recipient} gesendet. Sieh in deinem Postfach nach, ob sie angekommen ist.`,
      testUnavailable: "Es ist noch kein Mailserver eingerichtet.",
      testFailed: (reason: string): string =>
        `Die Testmail konnte nicht gesendet werden: ${reason}`,
      testError:
        "Die Testmail konnte gerade nicht angefordert werden. Bitte versuche es erneut.",
    },
  },
});
