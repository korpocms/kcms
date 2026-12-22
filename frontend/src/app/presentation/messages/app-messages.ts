import { defineCatalog } from "../../../core/i18n/public-api/catalog";

/**
 * The texts of the app's own pages.
 */
export const appMessages = defineCatalog({
  "de-DE": {
    shell: {
      productName: "KCMS",
      navigationLabel: "Bereiche",
      accountLabel: "Konto",
      profile: "Mein Profil",
      settings: "Einstellungen",
      signOut: "Abmelden",
    },
    navigation: {
      home: "Übersicht",
      people: "Personen",
      events: "Veranstaltungen",
      manage: "Verwaltung",
      manageOpen: (count: number): string =>
        `Verwaltung, ${count} ${count === 1 ? "offene Registrierung" : "offene Registrierungen"}`,
    },
    settings: {
      title: "Einstellungen",
      description: "Deine persönlichen Einstellungen.",
      appearance: {
        title: "Darstellung",
        description:
          "Wähle, ob die Anwendung hell oder dunkel erscheint. Gilt nur in diesem Browser.",
        label: "Design",
        system: "Wie das System",
        systemDescription: "Folgt der Einstellung deines Geräts.",
        light: "Hell",
        dark: "Dunkel",
      },
      calendar: {
        title: "Kalender abonnieren",
        description:
          "Deine Termine in Apple Kalender, Google Kalender oder Outlook. Änderungen kommen beim nächsten Abruf an.",
      },
    },
    manage: {
      members: "Mitglieder",
      statuses: "Status",
      semesters: "Semester",
      positions: "Funktionsträger",
      events: "Termine",
      obligations: "Verbindlichkeiten",
      users: "Benutzer",
      registrations: "Registrierungen",
      registrationsOpen: (count: number): string =>
        `Registrierungen, ${count} offen`,
      configuration: "Konfiguration",
    },
    configuration: {
      title: "Konfiguration",
      description:
        "Diese Einstellungen gelten für die ganze Installation und alle Mitglieder.",
    },
    home: {
      title: (displayName: string): string => `Willkommen, ${displayName}`,
      message: "Termine und Geburtstage deiner Verbindung im Semester.",
      semester: "Semester",
      timeline: "Termine und Geburtstage",
      notRegistered: "nicht angemeldet",
      subscribeBirthdays: "Geburtstage abonnieren",
      birthday: (age: number, name: string): string =>
        `${age}. Geburtstag von ${name}`,
    },
    failed: {
      title: "Das hat nicht geklappt",
      message:
        "Die Anwendung ist gerade nicht erreichbar. Bitte versuche es in einem Moment erneut.",
      retry: "Erneut versuchen",
    },
    notFound: {
      title: "Seite nicht gefunden",
      message: "Die Adresse ist veraltet oder falsch geschrieben.",
      home: "Zur Übersicht",
      signedOutMessage:
        "Die Adresse ist veraltet oder falsch geschrieben, oder die Seite ist nur für Mitglieder sichtbar. Melde dich an, um sie zu sehen.",
      logIn: "Anmelden",
    },
    cookiesRefused: {
      title: "Einrichtung und Anmeldung sind hier nicht möglich",
      message:
        "Dieser Browser speichert die dafür nötigen Cookies nicht, weil die Seite ohne HTTPS geöffnet ist. Safari tut das auch bei http://localhost. Die öffentlichen Seiten funktionieren weiter. Öffne KCMS über HTTPS oder, in der lokalen Entwicklung, in Chrome oder Firefox.",
    },
  },
});
