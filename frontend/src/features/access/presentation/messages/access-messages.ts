import { defineCatalog } from "../../../../core/i18n/public-api/catalog";
import { searchLabels } from "../../../../core/i18n/public-api/search-labels";

/**
 * The texts of the Access feature's screens.
 */
export const accessMessages = defineCatalog({
  "de-DE": {
    search: searchLabels["de-DE"],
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
      forgot: "Passwort vergessen?",
    },
    forgotPassword: {
      title: "Passwort vergessen",
      description:
        "Gib die E-Mail-Adresse deines Kontos ein. Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst.",
      email: "E-Mail-Adresse",
      emailMissing: "Bitte gib deine E-Mail-Adresse ein.",
      submit: "Link anfordern",
      requestedTitle: "Schau in dein Postfach",
      requestedMessage:
        "Wenn ein Konto mit dieser Adresse existiert, haben wir dir einen Link geschickt. Er ist eine Stunde gültig. Findest du keine E-Mail, schau im Spam-Ordner nach oder wende dich an einen Administrator.",
      unavailable:
        "Passwort-Zurücksetzen per E-Mail ist nicht eingerichtet. Wende dich an einen Administrator.",
      throttled: (retryAfterSeconds: number): string =>
        `Zu viele Anfragen. Bitte versuche es ${waitingTime(retryAfterSeconds)} erneut.`,
      failed: "Das hat gerade nicht geklappt. Bitte versuche es später erneut.",
      login: "Zurück zur Anmeldung",
    },
    users: {
      title: "Benutzerkonten",
      list: "Benutzerkonten",
      empty: "Noch keine Benutzerkonten.",
      name: "Name",
      email: "E-Mail-Adresse",
      close: "Schließen",
      loading: "Wird geladen …",
      loadFailed:
        "Die Benutzerkonten konnten nicht geladen werden. Bitte lade die Seite neu.",
      nothingSelectedTitle: "Nichts ausgewählt",
      nothingSelectedMessage: "Wähle links ein Benutzerkonto.",
      administrator: "Administrator",
      blocked: "Gesperrt",
      noPassword: "Einladung offen",
      active: "Aktiv",
      filter: "Filter",
      resetFilter: "Filter zurücksetzen",
      standing: "Stand",
      onlyFilter: "nur",
      selectAll: "Alle auswählen",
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
      noMember:
        "Das geht nicht: Ohne Mitglied darf nur ein Administrator das CMS nutzen. Verknüpfe das Konto zuerst unter Mitglieder mit einer Person.",
      passwordLink: {
        action: "Passwort-Link erstellen",
        title: "Passwort-Link erstellen",
        description: {
          activation: (name: string): string =>
            `${name} hat noch kein Passwort. Mit dem Link legt ${name} das erste Passwort fest. Ein älterer Link für das Konto wird ungültig.`,
          reset: (name: string): string =>
            `Mit dem Link legt ${name} ein neues Passwort fest. Das bisherige Passwort gilt weiter, bis der Link verwendet wird. Ein älterer Link für das Konto wird ungültig.`,
        },
        delivery: "Wie kommt der Link an?",
        mail: "Per E-Mail senden",
        mailHint: (email: string): string => `An ${email}.`,
        mailUnavailable: {
          "main-address-missing":
            "Die Hauptadresse der Seite fehlt noch, daher geht das noch nicht. Ein Administrator trägt sie in der Konfiguration ein.",
          "mail-not-configured":
            "Der E-Mail-Versand ist noch nicht eingerichtet, daher geht das noch nicht.",
        },
        show: "Link anzeigen",
        showHint:
          "Du siehst den Link einmal und gibst ihn selbst weiter. Er wird danach nicht mehr angezeigt.",
        submit: "Link erstellen",
        cancel: "Abbrechen",
        shownTitle: (name: string): string => `Passwort-Link für ${name}`,
        shownDescription:
          "Gib den Link nur an diese Person weiter. Er wird nur jetzt angezeigt.",
        link: "Link",
        copy: "Kopieren",
        copied: "Kopiert",
        validUntil: (date: string): string =>
          `Gültig bis ${date}, nur einmal verwendbar.`,
        done: "Fertig",
        mailedTitle: "Passwort-Link gesendet",
        mailedDescription: (email: string, date: string): string =>
          `Der Link ist per E-Mail an ${email} unterwegs. Gültig bis ${date}, nur einmal verwendbar.`,
        mailFailedDescription:
          "Die E-Mail mit dem Link ging nicht raus. Gib den Link nur an diese Person weiter. Er wird nur jetzt angezeigt.",
        mailUnavailableNotice:
          "Der E-Mail-Versand ist nicht eingerichtet. Lass dir den Link anzeigen und gib ihn selbst weiter.",
        unknownAccount: "Das ging nicht: Das Konto gibt es nicht mehr.",
        failed:
          "Der Link konnte gerade nicht erstellt werden. Bitte versuche es erneut.",
      },
      invitation: {
        section: "Einladung",
        standing: "Stand",
        open: "Offen – noch kein Passwort festgelegt.",
        action: "Einladung erneut senden",
        question: "Einladung erneut senden?",
        description: (name: string, email: string): string =>
          `${name} bekommt per E-Mail an ${email} einen neuen Link, mit dem ${name} das erste Passwort festlegt. Ein älterer Link wird ungültig.`,
        send: "Senden",
        cancel: "Abbrechen",
        sentTitle: "Einladung gesendet",
        sentDescription: (email: string, date: string): string =>
          `Die Einladung ist per E-Mail an ${email} unterwegs. Der Link ist gültig bis ${date}.`,
        notSentTitle: "Einladung nicht gesendet",
        passOn:
          "Gib den Link nur an diese Person weiter. Er wird nur jetzt angezeigt.",
        administratorIssues: "Ein Administrator kann einen Link ausstellen.",
        hasPassword:
          "Das Konto hat schon ein Passwort, eine Einladung braucht es nicht mehr.",
        blocked: "Das Konto ist gesperrt. Entsperre es zuerst.",
        unknownAccount: "Das ging nicht: Das Konto gibt es nicht mehr.",
        failed:
          "Die Einladung konnte gerade nicht gesendet werden. Bitte versuche es erneut.",
        done: "Fertig",
      },
      mailProblems: {
        "main-address-missing":
          "Die E-Mail wurde nicht gesendet: Die Hauptadresse der Seite fehlt, die Links in E-Mails brauchen. Ein Administrator trägt sie in der Konfiguration unter „Allgemein“ ein.",
        "mail-not-configured":
          "Die E-Mail wurde nicht gesendet: Der E-Mail-Versand ist nicht eingerichtet.",
        "not-delivered":
          "Die E-Mail konnte nicht zugestellt werden: Der Mailserver war nicht erreichbar oder hat sie abgelehnt.",
      },
      refused: "Das ging nicht: Das Benutzerkonto gibt es nicht mehr.",
      failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
    },
    passwordLink: {
      checking: "Der Link wird geprüft …",
      title: {
        activation: "Willkommen – lege dein Passwort fest",
        reset: "Neues Passwort festlegen",
      },
      account: (name: string, email: string): string =>
        `Passwort festlegen für ${name} (${email}).`,
      password: "Neues Passwort",
      reveal: "Passwort anzeigen",
      ruleMissing: (characters: number): string =>
        characters === 1
          ? "Mindestens 12 Zeichen – noch ein Zeichen."
          : `Mindestens 12 Zeichen – noch ${characters} Zeichen.`,
      ruleMet: "Mindestens 12 Zeichen – erfüllt.",
      ruleTooLong: "Höchstens 128 Zeichen – bitte kürze das Passwort.",
      tooShort: "Das Passwort braucht mindestens 12 Zeichen.",
      tooLong: "Das Passwort darf höchstens 128 Zeichen haben.",
      rejected:
        "Das Passwort wurde nicht angenommen. Bitte wähle ein anderes mit 12 bis 128 Zeichen.",
      submit: "Passwort festlegen",
      invalidTitle: "Link nicht mehr gültig",
      invalidMessage: "Dieser Link ist abgelaufen oder wurde schon verwendet.",
      forgot: "Neuen Link anfordern",
      loadFailed:
        "Der Link konnte gerade nicht geprüft werden. Bitte lade die Seite neu.",
      failed:
        "Das Passwort konnte gerade nicht gespeichert werden. Bitte versuche es erneut.",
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
        affiliations: "Weitere Mitgliedschaften",
        notfallkontakte: "Notfallkontakte",
        photos: "Fotos",
        circulars: "Rundbrief",
        distributionLists: "Verteiler",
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
    devices: {
      list: "Geräte",
      loading: "Wird geladen …",
      loadFailed:
        "Die Geräte konnten nicht geladen werden. Bitte versuche es erneut.",
      empty: "Noch kein Gerät.",
      detail: (createdAt: string, lastUse: string): string =>
        `Hinzugefügt am ${createdAt} · ${lastUse}`,
      neverUsed: "Noch nicht verwendet",
      lastUsed: (at: string): string => `Zuletzt verwendet am ${at}`,
      add: "Gerät hinzufügen",
      limitReached:
        "Du hast schon 10 Geräte. Entferne eines, bevor du ein neues hinzufügst.",
      addTitle: "Gerät hinzufügen",
      addDescription:
        "Jedes Gerät bekommt ein eigenes Gerätepasswort, das nur für den Abgleich gilt.",
      addDescriptionWithFiles:
        "Jedes Gerät bekommt ein eigenes Gerätepasswort, das nur für den Abgleich und die Dateiablage gilt.",
      name: "Name",
      nameHint: "Zum Beispiel „iPhone“ oder „Laptop zu Hause“.",
      nameMissing: "Bitte gib dem Gerät einen Namen.",
      nameInvalid: "Der Name darf höchstens 100 Zeichen haben.",
      create: "Hinzufügen",
      cancel: "Abbrechen",
      createdTitle: (name: string): string => `„${name}“ einrichten`,
      createdDescription:
        "Das Gerätepasswort wird nur jetzt angezeigt. Richte das Gerät ein, bevor du dieses Fenster schließt.",
      server: "Server",
      username: "Benutzername",
      password: "Gerätepasswort",
      copyServer: "Server kopieren",
      copyUsername: "Benutzername kopieren",
      copyPassword: "Gerätepasswort kopieren",
      copied: "Kopiert",
      copyFailed: "Kopieren nicht möglich",
      separateAccounts:
        "Auf iPhone und Mac sind Kontakte und Kalender zwei getrennte Accounts. Richte beide mit demselben Server, Benutzernamen und Gerätepasswort ein.",
      iphoneTitle: "iPhone",
      iphoneContacts: "iPhone: Kontakte",
      iphoneContactsSteps:
        "Öffne „Einstellungen“ → „Apps“ → „Kontakte“ → „Kontakte-Accounts“ → „Account hinzufügen“ → „Andere“ → „CardDAV-Account hinzufügen“ und gib Server, Benutzername und Gerätepasswort ein.",
      iphoneCalendar: "iPhone: Kalender",
      iphoneCalendarSteps:
        "Öffne „Einstellungen“ → „Apps“ → „Kalender“ → „Kalender-Accounts“ → „Account hinzufügen“ → „Andere“ → „CalDAV-Account hinzufügen“ und gib Server, Benutzername und Gerätepasswort ein.",
      macTitle: "Mac",
      macContacts: "Mac: Kontakte",
      macContactsSteps:
        "Öffne „Systemeinstellungen“ → „Internetaccounts“ → „Account hinzufügen“ → „Anderen Account hinzufügen“ → „CardDAV-Account“, wähle den Accounttyp „Manuell“ und gib dieselben Angaben ein.",
      macCalendar: "Mac: Kalender",
      macCalendarSteps:
        "Öffne „Systemeinstellungen“ → „Internetaccounts“ → „Account hinzufügen“ → „Anderen Account hinzufügen“ → „CalDAV-Account“, wähle den Accounttyp „Manuell“ und gib dieselben Angaben ein.",
      androidTitle: "Android",
      androidSteps:
        "Installiere die App DAVx⁵ und scanne mit der Kamera diesen QR-Code. Bist du gerade auf dem Android-Gerät, öffne DAVx⁵ direkt. Wähle danach in DAVx⁵ aus, was abgeglichen werden soll. Der QR-Code enthält das Gerätepasswort, zeige ihn also niemandem.",
      qrCode: "QR-Code zum Einrichten von DAVx⁵",
      openDavx5: "In DAVx⁵ öffnen",
      syncCalendar: "Kalender",
      syncContactsAndCalendar: "Kontakte und Kalender",
      files: "Dateiablage als Laufwerk",
      filesReadOnly:
        "Das Laufwerk ist schreibgeschützt: Du kannst Dateien öffnen und kopieren, aber nur in KCMS ändern.",
      filesAddress: "Adresse",
      copyFilesAddress: "Adresse kopieren",
      filesMac: "Mac: Finder",
      filesMacSteps:
        "Wähle im Finder „Gehe zu“ → „Mit Server verbinden“, gib die Adresse ein und melde dich mit Benutzername und Gerätepasswort an.",
      filesWindows: "Windows: Explorer",
      filesWindowsSteps:
        "Wähle im Explorer „Dieser PC“ → „Netzlaufwerk verbinden“ oder „Netzwerkadresse hinzufügen“, gib die Adresse ein und melde dich mit Benutzername und Gerätepasswort an. Dateien über etwa 50 MB lehnt Windows ohne geänderte Einstellung ab.",
      filesAndroid: "Android: DAVx⁵",
      filesAndroidSteps:
        "Öffne in DAVx⁵ im Menü „WebDAV-Mounts“ und füge die Adresse mit Benutzername und Gerätepasswort hinzu. Der QR-Code oben richtet nur den Abgleich ein, nicht das Laufwerk.",
      done: "Fertig",
      remove: "Entfernen",
      removeTitle: (name: string): string => `„${name}“ entfernen?`,
      removeCalendar:
        "Das Gerätepasswort gilt dann nicht mehr. Die Termine verschwinden beim nächsten Abgleich vom Gerät. Kopien in Backups bleiben erhalten.",
      removeContactsAndCalendar:
        "Das Gerätepasswort gilt dann nicht mehr. Die Kontakte und Termine verschwinden beim nächsten Abgleich vom Gerät. Kopien in Backups bleiben erhalten.",
      removeFiles:
        "Auch die Dateiablage lässt sich dort nicht mehr öffnen. Schon kopierte Dateien bleiben auf dem Gerät.",
      removed: (name: string): string => `„${name}“ ist entfernt.`,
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
