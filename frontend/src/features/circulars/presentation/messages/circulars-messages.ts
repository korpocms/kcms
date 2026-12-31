import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

const people = (count: number): string =>
  `${count} ${count === 1 ? "Person" : "Personen"}`;

/**
 * The texts of the Circulars feature's page.
 */
export const circularsMessages = defineCatalog({
  "de-DE": {
    title: "Rundbrief",
    description: "Links schreibst du, rechts wählst du, wer ihn bekommt.",
    loading: "Die Empfänger werden geladen …",
    loadFailed:
      "Die Seite konnte nicht geladen werden. Bitte versuche es erneut.",
    mailUnconfigured:
      "Der E-Mail-Versand ist noch nicht eingerichtet. Ein Administrator kann ihn unter Konfiguration › E-Mail-Versand einrichten.",
    replyMissing:
      "Du hast keine E-Mail-Adresse, an die Antworten gehen könnten. Trage eine in deinem Profil ein.",
    content: "Inhalt",
    subject: "Betreff",
    body: "Nachricht",
    dropText: "Dateien hierher ziehen oder",
    pick: "auswählen",
    dropping: "Loslassen zum Anhängen",
    limit: (maxFiles: number, maxSize: string): string =>
      `höchstens ${maxFiles} Dateien, zusammen ${maxSize}`,
    remove: (name: string): string => `${name} entfernen`,
    tooMany: (maxFiles: number): string => `Höchstens ${maxFiles} Dateien.`,
    tooLarge: (maxSize: string): string => `Zusammen höchstens ${maxSize}.`,
    fileRefused: (name: string): string =>
      `${name} kann nicht angehängt werden.`,
    recipients: "Empfänger",
    recipientMode: "Empfänger wählen",
    recipientModes: { statuses: "An Status", list: "An einen Verteiler" },
    statuses: "Status",
    lists: "Verteiler",
    noListsTitle: "Noch keine Verteiler",
    noListsMessage:
      "Verteiler werden unter Verwaltung › Verteiler angelegt. Bis dahin kannst du an Status senden.",
    people,
    from: (name: string): string => `Von ${name}`,
    replyTo: (address: string): string => `Antworten gehen an ${address}`,
    send: "Rundbrief senden",
    missing: (parts: readonly ("recipients" | "subject" | "body")[]): string =>
      `Es fehlt noch: ${parts
        .map(
          (part) =>
            ({
              recipients: "Empfänger",
              subject: "Betreff",
              body: "Nachricht",
            })[part],
        )
        .join(", ")}.`,
    confirm: {
      title: "Rundbrief senden?",
      statuses: (count: number, names: readonly string[]): string =>
        `An ${people(count)} (${names.join(", ")}).`,
      list: (count: number, name: string): string =>
        `An ${people(count)} (Verteiler ${name}).`,
      rest: (count: number): string =>
        `An die übrigen ${people(count)}, die ihn noch nicht erhalten haben.`,
      from: "Von",
      reply: "Antwort",
      subject: "Betreff",
      attachments: "Anhänge",
      attachmentList: (names: readonly string[], size: string): string =>
        names.length === 0
          ? "keine"
          : `${names.length} (${size}): ${names.join(", ")}`,
      cancel: "Abbrechen",
      confirm: (count: number): string => `An ${people(count)} senden`,
    },
    sent: (reached: number, skipped: readonly string[]): string =>
      `Rundbrief an ${people(reached)} gesendet.${
        skipped.length === 0
          ? ""
          : ` ${people(skipped.length)} ${skipped.length === 1 ? "hat" : "haben"} keine E-Mail-Adresse und ${skipped.length === 1 ? "wurde" : "wurden"} übersprungen: ${skipped.join(", ")}.`
      }`,
    partial: (reached: number, notReached: number, reason: string): string =>
      `An ${reached} von ${people(reached + notReached)} gesendet. ${people(notReached)} ${notReached === 1 ? "hat" : "haben"} den Rundbrief nicht erhalten: ${reason}`,
    reason: {
      connect: "Der Mailserver war nicht erreichbar.",
      authenticate: "Die Anmeldung am Mailserver ist gescheitert.",
      rejected: (smtpCode: number | null): string =>
        smtpCode === null
          ? "Der Mailserver hat abgelehnt."
          : `Der Mailserver hat abgelehnt (SMTP ${smtpCode}).`,
      other: (smtpCode: number | null): string =>
        smtpCode === null
          ? "Der Versand ist gescheitert."
          : `Der Versand ist gescheitert (SMTP ${smtpCode}).`,
    },
    notReached: (names: readonly string[]): string =>
      `Nicht erhalten: ${names.join(", ")}`,
    draftKept: "Betreff, Nachricht und Anhänge sind noch da.",
    retry: (count: number): string => `An die übrigen ${count} senden`,
    refused: {
      "draft-invalid":
        "Betreff und Nachricht dürfen nicht leer sein, der Betreff höchstens 200 Zeichen lang.",
      "mail-not-configured": "Der E-Mail-Versand ist noch nicht eingerichtet.",
      "no-recipients":
        "Keiner der gewählten Empfänger hat eine E-Mail-Adresse. Es wurde nichts gesendet.",
      "too-many-files": "Der Rundbrief hat zu viele Anhänge.",
      "files-too-large": "Die Anhänge sind zusammen zu groß.",
      "file-refused":
        "Ein Anhang ist ein Programm oder Skript und wurde abgelehnt.",
      "sender-address-missing":
        "Du hast keine E-Mail-Adresse, an die Antworten gehen könnten. Trage eine in deinem Profil ein.",
      "too-large": "Die Anhänge sind zu groß.",
      "unknown-list":
        "Den gewählten Verteiler gibt es nicht mehr. Es wurde nichts gesendet. Wähle andere Empfänger; was du geschrieben hast, ist noch da.",
    },
    sendFailed:
      "Der Rundbrief konnte nicht gesendet werden. Bitte versuche es erneut.",
    outcomeUnknown:
      "Der Server hat nicht geantwortet. Der Rundbrief kann trotzdem schon gesendet worden sein. Prüfe das, bevor du ihn erneut sendest, zum Beispiel bei einem Empfänger oder in deinem eigenen Postfach, falls du ihn auch bekommen solltest.",
    leave: {
      title: "Seite verlassen?",
      draft:
        "Der Rundbrief ist noch nicht gesendet. Was du geschrieben hast, geht verloren.",
      partial:
        "Der Rundbrief hat noch nicht alle erreicht. Was du geschrieben hast, geht verloren.",
      stay: "Bleiben",
      leave: "Verlassen",
    },
    /**
     * A size in kilobytes below a megabyte, else in megabytes with one
     * decimal, both of 1024, as the server counts the limit.
     */
    fileSize: (bytes: number, number: (value: number) => string): string =>
      bytes < 1024 * 1024
        ? `${number(Math.max(1, Math.ceil(bytes / 1024)))} KB`
        : `${number(Math.round((bytes / (1024 * 1024)) * 10) / 10)} MB`,
  },
});
