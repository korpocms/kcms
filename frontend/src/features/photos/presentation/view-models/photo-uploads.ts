import { useSyncExternalStore } from "react";
import type {
  PhotosFacade,
  UploadOutcome,
} from "../../domain/public-api/photos-facade";
import type { PhotoUpload } from "../views/upload-progress-view";

/** The event photos are uploaded into. */
export type UploadTarget = { readonly id: string; readonly title: string };

type Job = {
  readonly id: string;
  readonly file: File;
  readonly target: UploadTarget;
  readonly facade: PhotosFacade;
  readonly onUploaded: () => void;
};

// The uploads outlive the page that started them, so they live here and
// not in a page's state: the progress shows on every page while they run.
// ponytail: one queue for the whole app in module state; move it into a
// core store once other features report progress too.
let uploads: readonly PhotoUpload[] = [];
const listeners = new Set<() => void>();
const queue: Job[] = [];
let isRunning = false;
let counter = 0;

function publish(next: readonly PhotoUpload[]): void {
  uploads = next;
  for (const listener of listeners) {
    listener();
  }
}

function setStatus(id: string, status: PhotoUpload["status"]): void {
  publish(
    uploads.map((upload) =>
      upload.id === id ? { ...upload, status } : upload,
    ),
  );
}

async function run(): Promise<void> {
  if (isRunning) {
    return;
  }
  isRunning = true;
  for (let job = queue.shift(); job !== undefined; job = queue.shift()) {
    const { id, file, target } = job;
    // It stays waiting while it is prepared and until the network client
    // has a free slot for it.
    const outcome = await job.facade.upload(target.id, file, {
      onStart: () => setStatus(id, { kind: "sending", fraction: 0 }),
      onProgress: (fraction) => setStatus(id, { kind: "sending", fraction }),
    });
    setStatus(id, statusOf(outcome));
    if (outcome.kind === "uploaded") {
      job.onUploaded();
    }
  }
  isRunning = false;
}

function statusOf(outcome: UploadOutcome): PhotoUpload["status"] {
  switch (outcome.kind) {
    case "uploaded":
      return { kind: "done" };
    case "unknownEvent":
    case "unreadable":
    case "unsupported":
    case "tooLarge":
    case "unavailable":
      return { kind: "failed", problem: outcome.kind };
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
    case "cancelled":
      return { kind: "failed", problem: "failed" };
  }
}

/**
 * Uploads the photos into the event, one after the other, after those
 * already waiting. onUploaded runs after each photo that arrived, such as
 * to show it in its album. Starting while nothing runs drops the uploads
 * that finished before, so the progress counts only the new ones.
 */
export function startPhotoUploads(
  facade: PhotosFacade,
  target: UploadTarget,
  files: readonly File[],
  onUploaded: () => void,
): void {
  if (files.length === 0) {
    return;
  }
  const kept = isRunning || queue.length > 0 ? uploads : [];
  const jobs = files.map((file): Job => {
    counter += 1;
    return { id: `upload-${counter}`, file, target, facade, onUploaded };
  });
  queue.push(...jobs);
  publish([
    ...kept,
    ...jobs.map(
      (job): PhotoUpload => ({
        id: job.id,
        name: job.file.name,
        eventId: target.id,
        eventTitle: target.title,
        status: { kind: "waiting" },
      }),
    ),
  ]);
  void run();
}

/** Removes the finished uploads, such as when their progress is closed. */
export function clearFinishedUploads(): void {
  publish(
    uploads.filter(
      (upload) =>
        upload.status.kind === "waiting" || upload.status.kind === "sending",
    ),
  );
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The uploads of this visit, running and finished, in the order started. */
export function currentPhotoUploads(): readonly PhotoUpload[] {
  return uploads;
}

/** The uploads, as currentPhotoUploads, kept current in a component. */
export function usePhotoUploads(): readonly PhotoUpload[] {
  return useSyncExternalStore(subscribe, currentPhotoUploads);
}
