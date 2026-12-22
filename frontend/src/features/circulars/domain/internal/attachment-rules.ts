import type { AttachmentCheck, AttachmentIssue } from "../model/circulars";

/**
 * The extensions of executable and script files, which a Rundbrief never
 * carries (PRD 010). The server refuses them again.
 */
const REFUSED_EXTENSIONS: readonly string[] = [
  "exe",
  "bat",
  "cmd",
  "com",
  "scr",
  "js",
  "vbs",
  "ps1",
  "msi",
  "jar",
];

/**
 * Checks files as soon as they are chosen, before anything is uploaded:
 * each added file is attached unless it is executable or would exceed
 * the number or the total size of the attachments. The first refusal is
 * reported.
 */
export function checkAttachments(
  attached: readonly File[],
  added: readonly File[],
  limits: { readonly maxFiles: number; readonly maxTotalBytes: number },
): AttachmentCheck {
  const accepted: File[] = [];
  let issue: AttachmentIssue | null = null;
  let count = attached.length;
  let bytes = attached.reduce((sum, file) => sum + file.size, 0);
  for (const file of added) {
    const refusal = refusalOf(file, count, bytes, limits);
    if (refusal !== null) {
      issue ??= refusal;
      continue;
    }
    accepted.push(file);
    count += 1;
    bytes += file.size;
  }
  return { accepted, issue };
}

function refusalOf(
  file: File,
  count: number,
  bytes: number,
  limits: { readonly maxFiles: number; readonly maxTotalBytes: number },
): AttachmentIssue | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (file.name.includes(".") && REFUSED_EXTENSIONS.includes(extension)) {
    return { kind: "refused", name: file.name };
  }
  if (count >= limits.maxFiles) {
    return { kind: "too-many" };
  }
  if (bytes + file.size > limits.maxTotalBytes) {
    return { kind: "too-large" };
  }
  return null;
}
