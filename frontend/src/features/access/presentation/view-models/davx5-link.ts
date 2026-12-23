/**
 * The link that sets DAVx⁵ up for contacts sync on Android, as a QR code
 * or opened on the phone itself (ADR 046). DAVx⁵ connects over HTTPS to
 * the host, port included, with the username and password of the link.
 */
export function davx5Link(login: {
  readonly username: string;
  readonly password: string;
  readonly host: string;
}): string {
  const username = encodeURIComponent(login.username);
  const password = encodeURIComponent(login.password);
  return `davx5://${username}:${password}@${login.host}/dav/`;
}
