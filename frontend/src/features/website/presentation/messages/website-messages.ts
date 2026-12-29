import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/** "von 1 bis 20", or only the bound there is. */
function rangeText(minimum: number | null, maximum: number | null): string {
  return [
    minimum === null ? undefined : `von ${minimum}`,
    maximum === null ? undefined : `bis ${maximum}`,
  ]
    .filter((part) => part !== undefined)
    .join(" ");
}

/**
 * The texts of the page list and the page editor.
 */
export const websiteMessages = defineCatalog({
  "de-DE": {
    status: {
      draft: "Entwurf",
      published: "Veröffentlicht",
      changed: "Unveröffentlichte Änderungen",
      homepage: "Startseite",
    },
    list: {
      title: "Seiten",
      description:
        "Die öffentlichen Seiten der Website. Jeder kann sie ohne Anmeldung lesen, sobald sie veröffentlicht sind.",
      loading: "Die Seiten werden geladen …",
      failed: "Die Seiten konnten nicht geladen werden.",
      empty: "Noch keine Seiten",
      emptyMessage: "Lege die erste Seite an und fülle sie mit Bausteinen.",
      columns: {
        title: "Titel",
        address: "Adresse",
        status: "Status",
        savedAt: "Zuletzt gespeichert",
      },
      create: "Seite anlegen",
      navigation: "Navigation",
      settings: "Einstellungen",
    },
    create: {
      title: "Seite anlegen",
      description:
        "Besucher sehen die Seite erst, wenn du sie veröffentlichst.",
      name: "Titel",
      slug: "Adresse",
      slugHint: (slug: string): string =>
        slug === ""
          ? "Kleinbuchstaben, Ziffern und Bindestriche, etwa unser-haus."
          : `Die Seite ist später unter /${slug} erreichbar.`,
      slugInvalid:
        "Nur Kleinbuchstaben ohne Umlaute, Ziffern und einzelne Bindestriche dazwischen, höchstens 100 Zeichen.",
      slugTaken: "Eine andere Seite hat diese Adresse schon.",
      slugReserved: "Diese Adresse braucht KCMS selbst.",
      failed: "Die Seite konnte nicht angelegt werden. Versuch es noch einmal.",
      submit: "Anlegen",
      cancel: "Abbrechen",
    },
    editor: {
      back: "Seiten",
      loading: "Die Seite wird geladen …",
      failed: "Die Seite konnte nicht geladen werden.",
      missing: "Diese Seite gibt es nicht",
      missingMessage: "Vielleicht wurde sie gelöscht.",
      save: "Speichern",
      publish: "Veröffentlichen",
      preview: "Vorschau",
      previewHint: "Vorschau (neuer Tab)",
      unsaved:
        "Nicht gespeicherte Änderungen. Vorschau und Veröffentlichung verwenden den gespeicherten Stand.",
      title: "Titel",
      blocks: "Bausteine",
      noBlocks: "Die Seite hat noch keine Bausteine.",
      addBlock: "Baustein hinzufügen",
      block: (label: string, position: number): string =>
        `${position}. ${label}`,
      unknownBlock: "Unbekannter Baustein",
      unknownBlockMessage: "Entferne ihn, um die Seite zu speichern.",
      blockRefused: "Dieser Baustein wurde abgelehnt.",
      blockFlawed: "Fehler",
      blockActions: (block: string): string => `Aktionen für ${block}`,
      editBlock: "Bearbeiten",
      closeBlock: "Baustein schließen",
      done: "Fertig",
      moveBlockUp: "Nach oben",
      moveBlockDown: "Nach unten",
      removeBlock: "Entfernen",
      moveUp: (entry: string): string => `${entry} nach oben`,
      moveDown: (entry: string): string => `${entry} nach unten`,
      remove: (entry: string): string => `${entry} entfernen`,
      richTextHint:
        "Leerzeile für einen neuen Absatz, **fett**, *kursiv*, - für Listen, [Text](https://…) für Links.",
    },
    fieldErrors: {
      required: "Fülle dieses Feld aus.",
      tooLong: (maxLength: number | null): string =>
        maxLength === null
          ? "Der Text ist zu lang."
          : `Höchstens ${maxLength} Zeichen.`,
      outOfRange: (minimum: number | null, maximum: number | null): string =>
        `Gib eine Zahl ${rangeText(minimum, maximum)} ein.`,
      refused: "Dieser Wert wurde abgelehnt.",
      imageMissing: "Wähle ein Bild.",
      altMissing: "Beschreibe das Bild, oder markiere es als reinen Schmuck.",
      linkMissing: "Leg fest, wohin der Link führt.",
      linkRefused:
        "Dieser Link wurde abgelehnt. Vielleicht gibt es die Seite nicht mehr.",
      pageMissing: "Wähle eine Seite.",
      addressInvalid:
        "Die Adresse muss mit https://, mailto: oder tel: beginnen.",
      tooFew: (count: number): string =>
        count === 1
          ? "Füge mindestens einen Eintrag hinzu."
          : `Füge mindestens ${count} Einträge hinzu.`,
      tooMany: (count: number): string => `Höchstens ${count} Einträge.`,
    },
    entries: {
      empty: "Noch keine Einträge.",
      entry: (label: string, position: number): string =>
        `${label} ${position}`,
      add: (label: string): string => `${label} hinzufügen`,
    },
    image: {
      none: "Kein Bild gewählt.",
      choose: "Bild wählen",
      replace: "Anderes Bild wählen",
      press: "Gewähltes Bild ersetzen",
      remove: "Bild entfernen",
      alt: "Beschreibung des Bildes",
      altHint:
        "Was ist zu sehen? Den Text lesen Vorleseprogramme und Suchmaschinen.",
      decorative: "Das Bild ist reiner Schmuck",
      decorativeHint:
        "Vorleseprogramme überspringen es. Wähle das nur, wenn das Bild nichts Wichtiges zeigt.",
    },
    link: {
      target: "Ziel",
      targets: {
        none: "Kein Link",
        page: "Seite dieser Website",
        address: "Andere Adresse",
      },
      page: "Seite",
      address: "Adresse",
      addressHint:
        "Etwa https://verein.example, mailto:info@verein.example oder tel:+49301234.",
      label: "Beschriftung",
      labelHint: "Was Besucher lesen, etwa „Mehr erfahren“.",
    },
    picker: {
      title: "Bild wählen",
      description:
        "Wer die Adresse eines Bildes kennt, kann es ohne Anmeldung ansehen, auch bevor eine Seite es zeigt.",
      images: "Bilder der Website",
      empty: "Noch keine Bilder. Lade das erste hoch.",
      loading: "Die Bilder werden geladen …",
      failed: "Die Bilder konnten nicht geladen werden.",
      keyboardHint:
        "Mit den Pfeiltasten von Bild zu Bild, mit der Leertaste auswählen.",
      upload: "Bild hochladen",
      uploading: "Wird hochgeladen …",
      drop: "Zum Hochladen loslassen",
      choose: "Übernehmen",
      delete: "Bild löschen",
      used: (name: string, pages: readonly string[]): string =>
        `${name} – verwendet auf: ${pages.join(", ")}`,
      unused: (name: string): string => `${name} – auf keiner Seite verwendet`,
      deleteTitle: "Bild löschen?",
      deleteDescription:
        "Das Bild wird endgültig gelöscht. Das lässt sich nicht rückgängig machen.",
      notices: {
        unreadable:
          "Diese Datei lässt sich nicht als Bild lesen. Möglich sind JPEG, PNG und WebP.",
        tooLarge: "Das Bild ist zu groß für diesen Server.",
        unavailable:
          "Der Server kann keine Bilder verarbeiten. Ihm fehlt die PHP-Erweiterung gd.",
        uploadFailed:
          "Das Bild konnte nicht hochgeladen werden. Versuch es noch einmal.",
        inUse: "Eine Seite verwendet das Bild inzwischen. Es bleibt erhalten.",
        deleteFailed:
          "Das Bild konnte nicht gelöscht werden. Versuch es noch einmal.",
      },
    },
    notices: {
      rejected:
        "Die Seite wurde nicht gespeichert. Prüfe die markierten Stellen.",
      outdated:
        "Jemand anderes hat die Seite inzwischen gespeichert. Deine Änderungen wurden nicht gespeichert und stehen nur noch hier. Kopiere, was du behalten willst, und lade dann den neuen Stand.",
      gone: "Diese Seite gibt es nicht mehr.",
      homepage:
        "Diese Seite ist die Startseite. Sie bleibt veröffentlicht und lässt sich nicht löschen.",
      saveFailed:
        "Die Seite konnte nicht gespeichert werden. Versuch es noch einmal.",
      publicationFailed:
        "Die Veröffentlichung konnte nicht geändert werden. Versuch es noch einmal.",
      stillPublished: "Die Seite ist noch veröffentlicht.",
      deleteFailed:
        "Die Seite konnte nicht gelöscht werden. Versuch es noch einmal.",
      loadCurrent: "Neuen Stand laden",
    },
    sections: {
      page: "Titel und Adresse",
      pageDescription: "Wie die Seite heißt und wo Besucher sie finden.",
      blocksDescription:
        "Der Inhalt der Seite von oben nach unten. Zieh einen Baustein an eine andere Stelle, um die Reihenfolge zu ändern.",
      seo: "Suche und Teilen",
      seoDescription:
        "Was Suchmaschinen und geteilte Links von der Seite zeigen.",
    },
    danger: {
      title: "Gefahrenbereich",
      unpublish: "Seite zurückziehen",
      unpublishDescription:
        "Besucher sehen die Seite nicht mehr. Der Inhalt bleibt als Entwurf erhalten.",
      unpublishAction: "Zurückziehen",
      delete: "Seite löschen",
      deleteDescription:
        "Löscht die Seite mit allen gespeicherten Ständen. Das geht nur, solange sie nicht veröffentlicht ist.",
      deleteAction: "Löschen",
      homepageReason: "Die Startseite bleibt immer veröffentlicht.",
      publishedReason: "Zieh die Seite zuerst zurück.",
    },
    dialogs: {
      cancel: "Abbrechen",
      stay: "Bleiben",
      removeBlockTitle: "Baustein entfernen?",
      removeBlockDescription: (block: string): string =>
        `„${block}“ wird mit seinem Inhalt von der Seite entfernt.`,
      leaveTitle: "Seite verlassen?",
      leaveDescription:
        "Deine Änderungen sind noch nicht gespeichert und gehen verloren.",
      leave: "Verlassen",
      discardTitle: "Neuen Stand laden?",
      discardDescription:
        "Deine nicht gespeicherten Änderungen gehen dabei verloren.",
      discard: "Laden",
      unpublishTitle: "Seite zurückziehen?",
      unpublishDescription: (title: string): string =>
        `Besucher sehen „${title}“ danach nicht mehr.`,
      deleteTitle: "Seite löschen?",
      deleteDescription: (title: string): string =>
        `„${title}“ wird mit allen gespeicherten Ständen gelöscht. Das lässt sich nicht rückgängig machen.`,
    },
    toasts: {
      saved: "Gespeichert.",
      published: "Veröffentlicht.",
      unpublished: "Zurückgezogen.",
      "moved-page": "Adresse geändert.",
      added: "Der Baustein steht jetzt am Ende der Seite.",
      moved: (position: number, count: number): string =>
        `Der Baustein steht jetzt an Stelle ${position} von ${count}.`,
    },
  },
});
