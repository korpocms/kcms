import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * How the connection to the mail server is encrypted.
 */
export type MailEncryption = "none" | "starttls" | "tls";

/**
 * A header added to every mail, such as BIMI-Selector.
 */
export type MailHeader = {
  readonly name: string;
  readonly value: string;
};

/**
 * The mail settings without the password. While no mail server is
 * configured, configured is false and the fields hold the defaults of a
 * new configuration.
 */
export type MailSettings = {
  readonly configured: boolean;
  readonly host: string;
  readonly port: number;
  readonly encryption: MailEncryption;
  readonly username: string;
  readonly passwordSet: boolean;
  readonly senderAddress: string;
  readonly headers: readonly MailHeader[];
  /** The most recipients of one mail to many people, such as a circular. */
  readonly batchSize: number;
};

/**
 * What happens to the stored password: it stays, is replaced, or is
 * removed.
 */
export type PasswordChange =
  | { readonly kind: "keep" }
  | { readonly kind: "set"; readonly password: string }
  | { readonly kind: "remove" };

/**
 * The mail settings to save.
 */
export type MailSettingsDraft = {
  readonly host: string;
  readonly port: number;
  readonly encryption: MailEncryption;
  readonly username: string;
  readonly password: PasswordChange;
  readonly senderAddress: string;
  readonly headers: readonly MailHeader[];
  readonly batchSize: number;
};

/**
 * A value of the settings the API refused: a field, a part of one
 * header, the list of headers, or the settings as a whole.
 */
export type MailSettingsProblem =
  | {
      readonly kind: "field";
      readonly field:
        | "host"
        | "port"
        | "username"
        | "password"
        | "senderAddress"
        | "batchSize";
    }
  | {
      readonly kind: "header";
      readonly index: number;
      readonly part: "name" | "value";
    }
  | { readonly kind: "headers" }
  | { readonly kind: "settings" };

/**
 * How saving ended: saved, refused with the refused values, or a failed
 * request.
 */
export type MailSaveOutcome =
  | { readonly kind: "saved"; readonly settings: MailSettings }
  | {
      readonly kind: "rejected";
      readonly problems: readonly MailSettingsProblem[];
    }
  | RequestFailure;

/**
 * How the test mail ended: sent to the caller's address, not sent
 * because no mail server is configured, refused by the server with its
 * reason, or a failed request.
 */
export type TestMailOutcome =
  | { readonly kind: "sent"; readonly recipient: string }
  | { readonly kind: "unavailable" }
  | { readonly kind: "failed"; readonly reason: string }
  | RequestFailure;
