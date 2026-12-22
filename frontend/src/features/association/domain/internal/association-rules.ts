/** The name has at most this many characters. */
export const MAX_NAME_LENGTH = 100;

/** At most this many addresses, the main address included. */
export const MAX_ADDRESSES = 10;

const ORIGIN =
  /^(https?):\/\/([A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::([0-9]{1,5}))?\/?$/i;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * The address in the form in which the backend stores and compares
 * origins (ADR 030): lower-case scheme and host, without the default
 * port. Null for anything that is no http(s) origin without a path.
 */
export function normalizeAddress(address: string): string | null {
  const match = ORIGIN.exec(address.trim());
  if (match === null) {
    return null;
  }
  const scheme = (match[1] ?? "").toLowerCase();
  const host = (match[2] ?? "").toLowerCase();
  const port = match[3] ?? "";
  const defaultPort = scheme === "https" ? "443" : "80";
  return `${scheme}://${host}${port === "" || port === defaultPort ? "" : `:${port}`}`;
}

/**
 * Why the name would be refused, if it would.
 */
export function nameIssue(name: string): "none" | "invalid" {
  const trimmed = name.trim();
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it finds
  const controlCharacter = /[\u0000-\u001f\u007f-\u009f]/;
  return [...trimmed].length > MAX_NAME_LENGTH || controlCharacter.test(trimmed)
    ? "invalid"
    : "none";
}

/**
 * Why an address would be refused: no origin, the same as an earlier
 * one, or a main address without https outside the local machine.
 */
export type AddressIssue = "invalid" | "duplicate" | "needs-https";

/**
 * Why the list would be refused as a whole: it leaves out the address
 * this page was opened with, so the backend would refuse the next
 * request (ADR 030).
 */
export type AddressListIssue = "none" | "locks-out";

/**
 * The issues of the addresses by the same rules as the backend's, the
 * main address at index 0. An empty list is valid.
 */
export function addressIssues(
  addresses: readonly string[],
  currentAddress: string,
): {
  readonly addresses: ReadonlyMap<number, AddressIssue>;
  readonly list: AddressListIssue;
} {
  const issues = new Map<number, AddressIssue>();
  const seen = new Set<string>();
  addresses.forEach((address, index) => {
    const normalized = normalizeAddress(address);
    if (normalized === null) {
      issues.set(index, "invalid");
    } else if (
      index === 0 &&
      !normalized.startsWith("https://") &&
      !isLocal(normalized)
    ) {
      issues.set(index, "needs-https");
    } else if (seen.has(normalized)) {
      issues.set(index, "duplicate");
    }
    if (normalized !== null) {
      seen.add(normalized);
    }
  });
  return { addresses: issues, list: listIssue(seen, currentAddress) };
}

function listIssue(
  normalized: ReadonlySet<string>,
  currentAddress: string,
): AddressListIssue {
  if (normalized.size === 0) {
    return "none";
  }
  const current = normalizeAddress(currentAddress);
  return current !== null && normalized.has(current) ? "none" : "locks-out";
}

function isLocal(normalized: string): boolean {
  const host = normalized.replace(/^https?:\/\//, "").replace(/:\d+$/, "");
  return LOCAL_HOSTS.has(host);
}
