import { defineCatalog } from "../../../core/i18n/public-api/catalog";

/**
 * The texts of the app's own pages.
 */
export const appMessages = defineCatalog({
  "de-DE": {
    shell: {
      productName: "KCMS",
      navigationLabel: "Bereiche",
      signOut: "Abmelden",
    },
    navigation: {
      home: "Übersicht",
      profile: "Mein Profil",
      people: "Personen",
      manage: "Verwaltung",
      manageOpen: (count: number): string =>
        `Verwaltung, ${count} ${count === 1 ? "offene Registrierung" : "offene Registrierungen"}`,
      settings: "Einstellungen",
    },
    settings: {
      title: "Einstellungen",
      description: "Diese Einstellungen gelten nur in diesem Browser.",
      appearance: {
        title: "Darstellung",
        description: "Wähle, ob die Anwendung hell oder dunkel erscheint.",
        label: "Design",
        system: "Wie das System",
        systemDescription: "Folgt der Einstellung deines Geräts.",
        light: "Hell",
        dark: "Dunkel",
      },
    },
    manage: {
      members: "Mitglieder",
      statuses: "Status",
      semesters: "Semester",
      positions: "Funktionsträger",
      users: "Benutzer",
      registrations: "Registrierungen",
      registrationsOpen: (count: number): string =>
        `Registrierungen, ${count} offen`,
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
    plugin: {
      failed: {
        title: "Diese Erweiterung funktioniert gerade nicht",
        message:
          "Sie konnte nicht geladen werden oder hat einen Fehler. Der Rest der Anwendung funktioniert weiter.",
      },
      needsBuiltApp: {
        title: "Erweiterung nur in der gebauten Anwendung",
        message:
          "Erweiterungen laufen nur in der gebauten Anwendung, nicht im Vite-Entwicklungsserver.",
      },
      notFound: {
        title: "Seite nicht gefunden",
        message: "Diese Erweiterung hat keine Seite unter dieser Adresse.",
      },
    },
  },
});
