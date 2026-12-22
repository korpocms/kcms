import type { MailHeader } from "../model/mail-settings";

/** At most this many headers are added to every mail. */
export const MAX_MAIL_HEADERS = 20;

const NAME = /^[A-Za-z0-9-]{1,64}$/;
const MAX_VALUE_BYTES = 998;

/** The headers the mail module or the mail server set, in lower case. */
const RESERVED = new Set([
  "from",
  "to",
  "cc",
  "bcc",
  "reply-to",
  "sender",
  "subject",
  "date",
  "message-id",
  "return-path",
  "mime-version",
  "content-type",
  "content-transfer-encoding",
  "content-disposition",
  "received",
  "dkim-signature",
  "authentication-results",
]);

/**
 * Why a header would be refused, by the same rules as the backend's
 * (ADR 031): a malformed, reserved, or repeated name, or a value that is
 * empty, too long, or not one line.
 */
export type MailHeaderIssue = "name" | "reserved" | "duplicate" | "value";

/**
 * The issue of each header that has one, by index.
 */
export function mailHeaderIssues(
  headers: readonly MailHeader[],
): ReadonlyMap<number, MailHeaderIssue> {
  const issues = new Map<number, MailHeaderIssue>();
  const names = new Set<string>();
  const encoder = new TextEncoder();
  headers.forEach((header, index) => {
    const name = header.name.trim().toLowerCase();
    const value = header.value.trim();
    if (!NAME.test(header.name.trim())) {
      issues.set(index, "name");
    } else if (RESERVED.has(name)) {
      issues.set(index, "reserved");
    } else if (names.has(name)) {
      issues.set(index, "duplicate");
    } else if (
      value === "" ||
      encoder.encode(value).length > MAX_VALUE_BYTES ||
      hasControlCharacter(value)
    ) {
      issues.set(index, "value");
    }
    names.add(name);
  });
  return issues;
}

function hasControlCharacter(value: string): boolean {
  return [...value].some((character) => {
    const code = character.charCodeAt(0);
    return code < 0x20 || code === 0x7f;
  });
}
