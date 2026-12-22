import type { MemberProfileView } from "../../domain/public-api/members-facade";

/**
 * The member as a vCard 3.0, the version that iOS, Android, macOS, and
 * Windows import alike: name, nickname, birthday, e-mail, phone numbers,
 * addresses with their labels, and the photo given as a data URL.
 */
export function vcardOf(
  profile: MemberProfileView,
  photo: string | null,
): string {
  const parts = profile.name.split(" ");
  const lastName = parts.length > 1 ? (parts.at(-1) ?? "") : "";
  const firstName =
    parts.length > 1 ? parts.slice(0, -1).join(" ") : profile.name;
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeValue(lastName)};${escapeValue(firstName)};;;`,
    `FN:${escapeValue(profile.name)}`,
  ];
  if (profile.nickname !== null) {
    lines.push(`NICKNAME:${escapeValue(profile.nickname)}`);
  }
  if (profile.birthDate !== null) {
    lines.push(`BDAY:${profile.birthDate}`);
  }
  if (profile.email !== null) {
    lines.push(`EMAIL;TYPE=INTERNET:${escapeValue(profile.email)}`);
  }
  if (profile.mobile !== null) {
    lines.push(`TEL;TYPE=CELL:${escapeValue(profile.mobile)}`);
  }
  if (profile.phone !== null) {
    lines.push(`TEL;TYPE=VOICE:${escapeValue(profile.phone)}`);
  }
  for (const address of profile.addresses) {
    const street = [address.street, address.houseNumber]
      .filter((part) => part !== null)
      .join(" ");
    lines.push(
      `ADR;TYPE=${escapeValue(address.label)}:;${escapeValue(address.supplement ?? "")};${escapeValue(street)};${escapeValue(address.city)};${escapeValue(address.region ?? "")};${escapeValue(address.postcode)};${escapeValue(address.countryCode)}`,
    );
  }
  const embedded =
    photo === null
      ? null
      : /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(photo);
  if (embedded !== null) {
    lines.push(
      `PHOTO;ENCODING=b;TYPE=${(embedded[1] ?? "jpeg").toUpperCase()}:${embedded[2] ?? ""}`,
    );
  }
  lines.push("END:VCARD");
  // vCard lines end with CRLF and long lines are folded at 75 octets.
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/**
 * Offers the vCard as a file named after the member, which phones and
 * computers open in their contacts app.
 */
export function downloadVcard(name: string, vcard: string): void {
  const url = URL.createObjectURL(
    new Blob([vcard], { type: "text/vcard;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "Kontakt"}.vcf`;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeValue(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function fold(line: string): string {
  const chunks: string[] = [];
  for (let start = 0; start < line.length; start += 74) {
    chunks.push(line.slice(start, start + 74));
  }
  return chunks.join("\r\n ");
}
