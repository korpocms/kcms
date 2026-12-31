import { defineCatalog } from "../../../core/i18n/public-api/catalog";

/**
 * The texts of the app's own pages.
 */
export const appMessages = defineCatalog({
  "de-DE": {
    shell: {
      productName: "KCMS",
      documentTitle: "KC Management System",
      navigationLabel: "Bereiche",
      accountLabel: "Konto",
      accountHint: "Profil und Einstellungen",
      profile: "Mein Profil",
      settings: "Einstellungen",
      signOut: "Abmelden",
      menu: "Menü",
      closeMenu: "Menü schließen",
      transferNotice: "Dateien werden übertragen, anderes wartet.",
      /** The menu button's name with what is open behind it. */
      menuOpen: (open: readonly string[]): string =>
        ["Menü", ...open].join(", "),
      openRegistrations: (count: number): string =>
        `${count} ${count === 1 ? "offene Registrierung" : "offene Registrierungen"}`,
      openUpdate: {
        available: "Update verfügbar",
        failed: "Update fehlgeschlagen",
      },
    },
    navigation: {
      home: "Übersicht",
      people: "Personen",
      events: "Veranstaltungen",
      circulars: "Rundbrief",
      files: "Dateiablage",
      organizations: "Korporationsverzeichnis",
      photos: "Fotos",
      pages: "Seiten",
      manage: "Verwaltung",
      manageOpen: (count: number): string =>
        `Verwaltung, ${count} ${count === 1 ? "offene Registrierung" : "offene Registrierungen"}`,
      configure: "Konfiguration",
      system: "System",
      systemOpen: {
        available: "System, Update verfügbar",
        failed: "System, Update fehlgeschlagen",
      },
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
      devices: {
        title: "Geräte",
        calendar:
          "Deine Termine in der Kalender-App deiner Geräte. Änderungen kommen beim nächsten Abgleich an.",
        contactsAndCalendar:
          "Deine Termine in der Kalender-App deiner Geräte, dazu Namen, Telefonnummern, E-Mail-Adressen und Anschriften der Mitglieder in der Kontakte-App. Änderungen kommen beim nächsten Abgleich an.",
        files:
          "Alle deine Geräte, auch die schon eingerichteten, können außerdem die Dateien der Dateiablage öffnen, die du lesen darfst. Ein neues Gerät brauchst du dafür nur, wenn du das Gerätepasswort nicht mehr kennst.",
      },
    },
    manage: {
      members: "Mitglieder",
      semesters: "Semester",
      organizations: "Korporationen",
      distributionLists: "Verteiler",
      registrations: "Registrierungen",
      registrationsOpen: (count: number): string =>
        `Registrierungen, ${count} offen`,
    },
    configure: {
      statuses: "Mitgliedsstatus",
      positions: "Funktionen",
      obligations: "Verbindlichkeiten",
      users: "Benutzerkonten",
      general: "Allgemein",
    },
    system: {
      log: "Protokoll",
      health: "Zustand",
      updates: "Updates",
      updatesOpen: {
        available: "Updates, Update verfügbar",
        failed: "Updates, Update fehlgeschlagen",
      },
    },
    configuration: {
      title: "Allgemein",
      description:
        "Diese Einstellungen gelten für die ganze Installation und alle Mitglieder.",
    },
    home: {
      title: "Übersicht",
      message:
        "Was in deiner Verbindung im Semester passiert: Veranstaltungen, Statuswechsel, Bierfamilie und runde Geburtstage.",
      details: "Semesterdetails",
      period: (from: string, to: string): string => `${from} – ${to}`,
      since: (from: string): string => `Seit ${from}`,
      chargen: "Chargen",
      noChargen: "Für dieses Semester sind keine Chargen eingetragen.",
      timeline: "Zeitstrahl",
      empty: "In diesem Semester ist noch nichts eingetragen.",
      sourceEvents: "Veranstaltungen",
      sourceChargieren: "Chargiertermine",
      sourceStatus: "Status",
      sourceBierfamilie: "Bierfamilie",
      sourceBirthdays: "Geburtstage",
      cancelled: "Abgesagt",
      today: (date: string): string => `Heute · ${date}`,
      birthday: (age: number, name: string): string => `${name} wird ${age}`,
      status: (name: string, status: string): string =>
        `${name} wird ${status}`,
      leib: (leibfux: string, leibbursch: string): string =>
        `${leibfux} wird Leibfux von ${leibbursch}`,
      view: "Ansicht",
      viewOverview: "Überblick",
      viewTimeline: "Zeitstrahl",
      morning: (name: string): string => `Guten Morgen, ${name}`,
      day: (name: string): string => `Guten Tag, ${name}`,
      evening: (name: string): string => `Guten Abend, ${name}`,
      nextEvents: "Nächste Termine",
      noEvents: "In nächster Zeit sind keine Termine eingetragen.",
      ownDatesFailed:
        "Deine Chargiertermine konnten nicht geladen werden. Bitte versuche es später erneut.",
      allDay: "ganztägig",
      tasks: "Zu erledigen",
      requests: "Registrierungen freigeben",
      requestCount: (count: string): string =>
        `Registrierungen freigeben: ${count} offen`,
      photosCount: (count: string): string =>
        `Veranstaltungen ohne Fotos: ${count}`,
      dischargeCount: (count: string): string =>
        `Chargen dechargieren: ${count} offen`,
      eventsWithoutPhotos: "Veranstaltungen ohne Fotos",
      enterChargen: "Chargen eintragen",
      discharge: "Chargen dechargieren",
      updateTask: {
        available: "Update installieren",
        failed: "Update fehlgeschlagen",
      },
      addressMissing: "Adresse im Profil eintragen",
      photoMissing: "Foto im Profil hochladen",
      contactMissing: "Telefonnummer im Profil eintragen",
      leibburschMissing: "Leibbursch im Profil eintragen",
      confirmAddress: "Adresse bestätigen",
      confirmEmail: "E-Mail-Adresse bestätigen",
      taskWithDetail: (label: string, detail: string): string =>
        `${label}: ${detail}`,
      addressWithLabel: (address: string, label: string): string =>
        `${address} (${label})`,
      confirm: "Bestätigen",
      change: "Ändern",
      confirmFailed:
        "Die Bestätigung hat nicht geklappt. Bitte versuche es erneut.",
      birthdays: "Geburtstage",
      birthdayFilter: "Geburtstage",
      filter: "Filter",
      onlyFilter: "nur",
      selectAll: "Alle auswählen",
      reset: "Zurücksetzen",
      milestones: "Runde Geburtstage",
      allBirthdays: "Alle Geburtstage",
      noBirthdays: {
        milestones: "In nächster Zeit hat niemand einen runden Geburtstag.",
        all: "In nächster Zeit hat niemand Geburtstag.",
      },
      turns: (age: number): string => `wird ${age}`,
      jubilees: "Semesterjubiläen",
      noJubilees: "Keine Jubiläen",
      jubileesFailed:
        "Die Semesterjubiläen konnten nicht geladen werden. Bitte versuche es später erneut.",
      semesters: "Sem.",
      newPhotos: "Neue Fotos",
      seeAll: "Alle anzeigen",
      seeAllOf: (title: string): string => `Alle anzeigen: ${title}`,
      close: "Schließen",
      photoCount: (count: number): string =>
        count === 1 ? "1 Foto" : `${count} Fotos`,
    },
    events: {
      newChargierenDate: "Neuer Chargiertermin",
    },
    semester: {
      period: (from: string, to: string): string => `${from} – ${to}`,
      chargen: "Chargen",
      aemter: "Ämter",
      noChargen: "Für dieses Semester sind keine Chargen eingetragen.",
      noAemter: "Für dieses Semester sind keine Ämter eingetragen.",
      previous: (name: string): string => `‹ ${name}`,
      next: (name: string): string => `${name} ›`,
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
