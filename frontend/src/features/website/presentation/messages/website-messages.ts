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
      unknownBlockMessage:
        "Diese Version von KCMS kennt den Baustein nicht. Entferne ihn, um die Seite zu speichern.",
      blockRefused: "Dieser Baustein wurde abgelehnt.",
      moveUp: (block: string): string => `${block} nach oben`,
      moveDown: (block: string): string => `${block} nach unten`,
      remove: (block: string): string => `${block} entfernen`,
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
    danger: {
      title: "Zurückziehen und löschen",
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
