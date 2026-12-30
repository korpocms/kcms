import { defineCatalog } from "../../../../core/i18n/public-api/catalog";
import { searchLabels } from "../../../../core/i18n/public-api/search-labels";

/**
 * The texts of the Organizations feature's screens (PRD 015).
 */
export const organizationsMessages = defineCatalog({
  "de-DE": {
    search: searchLabels["de-DE"],
    directory: {
      title: "Korporationsverzeichnis",
      description:
        "Die aktiven und vertagten Verbindungen, Ortszirkel und Ortskartelle, nach Städten.",
      label: "Korporationen",
      search: "Korporationen durchsuchen",
      searchExample: "Name, Kürzel, Typ oder Stadt, z. B. KStV Bonn",
      loading: "Korporationen werden geladen …",
      loadFailed: "Die Korporationen konnten nicht geladen werden.",
      emptyTitle: "Noch keine Korporationen",
      emptyMessage:
        "Sobald Korporationen angelegt oder importiert sind, stehen sie hier.",
      noMatch: "Keine Korporation passt zur Suche.",
      count: (count: number) =>
        count === 1 ? "1 Korporation" : `${count} Korporationen`,
      number: (umbrella: string, number: string) =>
        `${umbrella} · Nr. ${number}`,
      suspended: "vertagt",
      noColours: "Keine Farben",
    },
    manage: {
      title: "Korporationen",
      description:
        "Verbindungen, Ortszirkel und Ortskartelle anlegen, ändern und löschen.",
      create: "Eintrag anlegen",
      moreActions: "Weitere Aktionen",
      palette: "Farbpalette",
      list: "Korporationen",
      search: "Korporationen durchsuchen",
      searchExample: "Name, Kürzel, Typ oder Ort",
      loading: "Korporationen werden geladen …",
      loadFailed: "Die Korporationen konnten nicht geladen werden.",
      emptyTitle: "Noch keine Korporationen",
      emptyMessage:
        "Lege die erste Korporation an, zum Beispiel die eigene Verbindung.",
      noMatch: "Keine Korporation passt zur Suche oder zum Filter.",
      count: (shown: number, total: number) =>
        shown === total
          ? total === 1
            ? "1 Korporation"
            : `${total} Korporationen`
          : `${shown} von ${total} Korporationen`,
      columns: {
        colours: "Farben",
        type: "Typ",
        name: "Name",
        city: "Ort",
        umbrella: "Dachverband",
      },
      /** The Dachverband with the number there, as in "KV · 85". */
      umbrellaNumber: (umbrella: string, number: string) =>
        `${umbrella} · ${number}`,
      filter: {
        type: "Typ",
        umbrella: "Dachverband",
        status: "Status",
        noType: "Ohne Typ",
        noUmbrella: "Ohne Dachverband",
      },
      record: "Korporation",
      actions: (title: string) => `Aktionen für ${title}`,
      openPage: "Seite öffnen",
      close: "Schließen",
      edit: "Bearbeiten",
      delete: "Löschen",
      save: "Speichern",
      cancel: "Abbrechen",
      emptyValue: "–",
      noColours: "Keine Farben",
      saved: "Gespeichert.",
      deleted: "Gelöscht.",
      unknownRecord: "Diese Korporation gibt es nicht mehr.",
      editors: {
        create: "Korporation anlegen",
        general: "Allgemeines bearbeiten",
        contact: "Kontakt bearbeiten",
        songs: "Wahlspruch und Lieder bearbeiten",
        colours: "Farben bearbeiten",
      },
      colourFields: {
        paletteLoading: "Farbpalette wird geladen …",
        paletteFailed: "Die Farbpalette konnte nicht geladen werden.",
        choice: "Farben",
        none: "Keine Farben",
        some: "Mit Farben",
        stripes: "Streifen",
        stripesHint: "Von oben nach unten, zwei bis vier Streifen.",
        stripe: (position: number) => `${position}. Streifen`,
        addStripe: "Streifen hinzufügen",
        removeStripe: "Unteren Streifen entfernen",
        ground: "Grund",
        noGround: "Kein Grund",
        percussion: "Perkussion",
        percussionModes: {
          none: "Keine",
          same: "Eine Farbe",
          split: "Oben und unten verschieden",
        },
        percussionColour: "Farbe der Perkussion",
        percussionTop: "Perkussion oben",
        percussionBottom: "Perkussion unten",
        preview: "Vorschau",
        incomplete: "Die Vorschau erscheint, sobald jede Farbe gewählt ist.",
      },
      fields: {
        name: "Name",
        abbreviation: "Kürzel",
        type: "Typ",
        typeHint: "Zum Beispiel KStV, AV oder Ortszirkel",
        city: "Ort",
        umbrella: "Dachverband",
        umbrellaNumber: "Nummer im Dachverband",
        status: "Status",
        founded: "Gründung",
        foundedHint: "Nur das Jahr ist nötig.",
        foundedDay: "Tag",
        foundedMonth: "Monat",
        foundedYear: "Jahr",
        website: "Website",
        mother: "Mutterverbindung",
        mergedInto: "fusioniert in",
        none: "Keine",
        addressExtra: "Zusatz",
        addressExtraHint: "Zum Beispiel c/o und der Sprecher eines Ortszirkels",
        street: "Straße und Hausnummer",
        postalCode: "PLZ",
        locality: "Ort der Anschrift",
        phone: "Telefon",
        email: "E-Mail",
        motto: "Wahlspruch",
        colourVerse: "Farbenstrophe",
        anthem: "Bundeslied",
        foxVerse: "Fuchsenstrophe",
      },
      problems: {
        missing: "Bitte ausfüllen.",
        yearMissing: "Ohne Jahr geht es nicht.",
        invalidDate: "Dieses Datum gibt es nicht.",
        motherCycle:
          "Eine Korporation kann nicht ihre eigene Mutter oder die Mutter ihrer Mutter sein.",
        invalidMergedInto:
          "Eine Korporation kann nicht in sich selbst fusionieren.",
        colourMissing: "Bitte eine Farbe wählen.",
      },
      /** On create, an entry of the same name and city, as in "KStV Askania-Burgundia · Bonn gibt es schon". */
      duplicate: (title: string, city: string) =>
        `${title} · ${city} gibt es schon. Speichern legt trotzdem einen weiteren Eintrag an.`,
      deleteTitle: "Korporation löschen?",
      deleteConsequence: (title: string) =>
        `${title} wird mit allen Angaben gelöscht. Das lässt sich nicht rückgängig machen.`,
      notices: {
        gone: "Das ging nicht: Die Korporation, ihre Mutter oder die Korporation, in die sie fusioniert ist, gibt es nicht mehr.",
        colours:
          "Das ging nicht: Die gespeicherten Farben passen nicht mehr zur Farbpalette.",
        stillReferenced:
          "Löschen ging nicht: Sie ist Mutter einer anderen Korporation oder eine andere ist in sie fusioniert. Setze stattdessen ihren Status.",
        failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      },
    },
    palette: {
      back: "Korporationen",
      title: "Farbpalette",
      description:
        "Die Farben, aus denen die Farben der Korporationen gewählt werden, mit ihren Schreibweisen und Zeichenfarben.",
      create: "Farbe hinzufügen",
      list: "Farben",
      loading: "Farbpalette wird geladen …",
      loadFailed: "Die Farbpalette konnte nicht geladen werden.",
      emptyTitle: "Noch keine Farben",
      emptyMessage:
        "Füge die erste Farbe hinzu, damit Korporationen Farben bekommen können.",
      count: (count: number) => (count === 1 ? "1 Farbe" : `${count} Farben`),
      columns: {
        swatch: "Zeichenfarbe",
        name: "Name",
        aliases: "Andere Schreibweisen",
        adjective: "Als Adjektiv",
        usage: "Verwendet",
      },
      drawingMissing: "Zeichenfarbe fehlt",
      emptyValue: "–",
      record: "Farbe",
      actions: (name: string) => `Aktionen für ${name}`,
      close: "Schließen",
      edit: "Bearbeiten",
      delete: "Löschen",
      save: "Speichern",
      cancel: "Abbrechen",
      saved: "Gespeichert.",
      deleted: "Gelöscht.",
      unknownRecord: "Diese Farbe gibt es nicht mehr.",
      usedIn: (count: number) =>
        count === 0
          ? "Noch nicht verwendet"
          : count === 1
            ? "In 1 Eintrag verwendet"
            : `In ${count} Einträgen verwendet`,
      notDeletable: (count: number) =>
        count === 1
          ? "In 1 Eintrag verwendet, daher nicht löschbar"
          : `In ${count} Einträgen verwendet, daher nicht löschbar`,
      sample: "Beispiel",
      aliases: "Schreibweisen",
      inText: "Im Text",
      /** The colour as Grund and as Perkussion, as in "auf weißem Grund · mit weißer Perkussion". */
      phrases: (ground: string, percussion: string) =>
        `${ground} · ${percussion}`,
      drawing: "Zeichenfarbe",
      missing: "fehlt",
      usage: "Verwendet",
      editors: {
        create: "Farbe hinzufügen",
        change: "Farbe bearbeiten",
      },
      fields: {
        name: "Name",
        aliases: "Andere Schreibweisen",
        aliasesHint: "Durch Kommas getrennt, z. B. weiss, weiß",
        adjective: "Adjektiv",
        adjectiveHint:
          "Der Stamm, z. B. golden für Gold oder silbern für Silber",
        invariable: "Wird nicht gebeugt, wie rosa, orange und lila",
        preview: (phrases: string) => `Im Text: ${phrases}`,
        drawing: "Zeichenfarbe",
        picker: "Farbe wählen",
        hex: "Hex-Wert",
        hexHint: "Zum Beispiel #1E7B34. Leer lassen, solange sie fehlt.",
        drawingHint:
          "Andere Farben brauchen eine andere Zeichenfarbe, und sie soll zum Namen passen.",
      },
      problems: {
        missing: "Bitte ausfüllen.",
        nameTaken:
          "So heißt schon eine andere Farbe, als Name oder als Schreibweise.",
        aliasTaken:
          "Eine Schreibweise ist der eigene Name oder gehört schon zu einer anderen Farbe.",
        invalidDrawing:
          "Bitte als # und sechs Hex-Ziffern angeben, z. B. #1E7B34.",
      },
      deleteTitle: "Farbe löschen?",
      deleteConsequence: (name: string) =>
        `${name} wird mit allen Schreibweisen gelöscht. Das lässt sich nicht rückgängig machen.`,
      notices: {
        gone: "Das ging nicht: Diese Farbe gibt es nicht mehr.",
        inUse:
          "Löschen ging nicht: Inzwischen verwendet eine Korporation diese Farbe.",
        failed: "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      },
    },
    page: {
      loading: "Korporation wird geladen …",
      loadFailed: "Die Korporation konnte nicht geladen werden.",
      unknownTitle: "Korporation nicht gefunden",
      unknownMessage:
        "Diese Korporation gibt es nicht im Verzeichnis. Vielleicht wurde ihre Adresse geändert.",
      /** The type before the name, as in "KStV Askania-Burgundia". */
      title: (type: string, name: string) => `${type} ${name}`,
      /** Kürzel and city below the title, as in "Ask-Bg · Bonn". */
      subtitle: (abbreviation: string, city: string) =>
        `${abbreviation} · ${city}`,
      /** A linked organization with its city, as in "KStV Rheno-Palatia · Köln". */
      link: (title: string, city: string) => `${title} · ${city}`,
      general: "Allgemeines",
      abbreviation: "Kürzel",
      type: "Typ",
      umbrella: "Dachverband",
      number: (umbrella: string, number: string) =>
        `${umbrella} · Nr. ${number}`,
      city: "Ort",
      status: "Status",
      founded: "Gründung",
      website: "Website",
      statuses: {
        active: "aktiv",
        suspended: "vertagt",
        dissolved: "aufgelöst",
        merged: "fusioniert",
      },
      colours: "Farben",
      colourText: "Bezeichnung",
      noColours: "Keine Farben",
      contact: "Kontakt",
      addressExtra: "Zusatz",
      street: "Straße",
      place: "PLZ Ort",
      phone: "Telefon",
      email: "E-Mail",
      history: "Geschichte",
      mother: "Mutterverbindung",
      mergedInto: "fusioniert in",
      daughters: "Töchter",
      mergedFrom: "aufgenommen durch Fusion",
      mottoAndSongs: "Wahlspruch und Lieder",
      motto: "Wahlspruch",
      colourVerse: "Farbenstrophe",
      anthem: "Bundeslied",
      foxVerse: "Fuchsenstrophe",
    },
  },
});
