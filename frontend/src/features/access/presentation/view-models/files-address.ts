/**
 * The address that opens the Dateiablage as a drive (ADR 052), port
 * included. File managers send the password with every request, so it is
 * always HTTPS.
 */
export function filesAddress(host: string): string {
  return `https://${host}/dav/files/`;
}
