/**
 * Photos chosen in the dialog of the page "Fotos", waiting for the album
 * of their event to take them over once it opens.
 */
let pending: {
  readonly eventId: string;
  readonly files: readonly File[];
} | null = null;

/** Leaves the files for the album of the event. */
export function handOverUploads(eventId: string, files: readonly File[]): void {
  pending = { eventId, files };
}

/** The files left for the album of the event, once; none otherwise. */
export function takeUploads(eventId: string): readonly File[] {
  if (pending === null || pending.eventId !== eventId) {
    return [];
  }
  const files = pending.files;
  pending = null;
  return files;
}
