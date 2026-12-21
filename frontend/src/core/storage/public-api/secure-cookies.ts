/**
 * The probe carries the attributes of the setup and session cookies, so
 * the browser treats it exactly like them (ADR 025, ADR 030).
 */
const PROBE = "__Host-kcms-cookie-probe";

/**
 * Whether the browser keeps `Secure` cookies on this page. Without them
 * neither the setup claim nor the session works: every browser drops them
 * on plain HTTP, and Safari also on `http://localhost`.
 */
export function browserKeepsSecureCookies(): boolean {
  try {
    // biome-ignore lint/suspicious/noDocumentCookie: only document.cookie passes the same checks as a Set-Cookie header; the Cookie Store API may decide otherwise.
    document.cookie = `${PROBE}=1; Path=/; Secure; SameSite=Strict`;
    const kept = document.cookie.split("; ").includes(`${PROBE}=1`);
    // biome-ignore lint/suspicious/noDocumentCookie: removes the probe set above.
    document.cookie = `${PROBE}=; Path=/; Secure; SameSite=Strict; Max-Age=0`;
    return kept;
  } catch {
    // Reading document.cookie throws where cookies are blocked outright.
    return false;
  }
}
