import { defineCatalog } from "../../../../core/i18n/public-api/catalog";

/**
 * The texts of the Association feature's sections.
 */
export const associationMessages = defineCatalog({
  "de-DE": {
    general: {
      title: "Allgemein",
      description:
        "Der Name der Verbindung und die Adressen, unter denen die Mitglieder KCMS öffnen.",
      loading: "Die allgemeinen Angaben werden geladen …",
      loadFailed: "Die allgemeinen Angaben konnten nicht geladen werden.",
      name: "Name der Verbindung",
      nameHint: "Steht als Absender in jeder E-Mail, die KCMS verschickt.",
      nameEmptyHint:
        "Ohne Namen tragen E-Mails keinen Absendernamen und nennen nur KCMS.",
      nameInvalid: "Höchstens 100 Zeichen in einer Zeile.",
      mainAddress: "Hauptadresse",
      mainAddressHint:
        "Links in E-Mails führen zu dieser Adresse. Gib die Adresse an, unter der die Mitglieder KCMS öffnen, etwa https://verbindung.example.",
      mainAddressMissing:
        "Ohne Hauptadresse verschickt KCMS keine Links per E-Mail, etwa Einladungen. Links anzeigen geht trotzdem.",
      mainAddressRequired: "Gib zuerst die Hauptadresse an.",
      mainAddressNeedsHttps:
        "Die Hauptadresse braucht https, außer auf dem eigenen Rechner (localhost).",
      furtherAddresses: "Weitere Adressen",
      furtherAddressesDescription:
        "Andere Adressen, unter denen KCMS auch erreichbar ist, etwa eine alte Domain. Sobald Adressen eingetragen sind, nimmt KCMS Änderungen nur noch über diese Adressen an.",
      furtherAddressesEmpty: "Keine weiteren Adressen.",
      furtherAddress: (number: number): string => `Weitere Adresse ${number}`,
      removeAddress: (number: number): string =>
        `Weitere Adresse ${number} entfernen`,
      addAddress: "Adresse hinzufügen",
      addressInvalid:
        "Gib eine Adresse wie https://verbindung.example an, ohne Pfad.",
      addressDuplicate: "Diese Adresse steht schon weiter oben.",
      addressRefused: "Diese Adresse wurde abgelehnt.",
      locksOut: (current: string): string =>
        `Die Adresse, unter der du KCMS gerade geöffnet hast (${current}), muss eingetragen sein. Sonst würde KCMS deine nächsten Änderungen ablehnen.`,
      rejected: "Bitte prüfe die markierten Angaben.",
      saveFailed: "Das Speichern hat nicht geklappt. Bitte versuche es erneut.",
      save: "Speichern",
      saved: "Die allgemeinen Angaben sind gespeichert.",
    },
  },
});
