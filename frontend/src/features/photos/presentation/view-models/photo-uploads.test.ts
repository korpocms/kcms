import { describe, expect, it, vi } from "vitest";
import type {
  PhotosFacade,
  UploadOutcome,
  UploadProgress,
} from "../../domain/public-api/photos-facade";
import {
  clearFinishedUploads,
  currentPhotoUploads,
  startPhotoUploads,
} from "./photo-uploads";

function facadeWith(results: readonly ("uploaded" | "unreadable")[]) {
  const pending = [...results];
  return {
    upload: vi.fn(async () => ({ kind: pending.shift() ?? "uploaded" })),
  } as unknown as PhotosFacade;
}

const file = (name: string) => new File(["x"], name, { type: "image/jpeg" });

const kinds = () =>
  currentPhotoUploads().map((upload) => `${upload.name}:${upload.status.kind}`);

describe("startPhotoUploads", () => {
  it("uploads one after the other and reports each photo that arrived", async () => {
    const facade = facadeWith(["uploaded", "unreadable"]);
    const uploaded = vi.fn();
    startPhotoUploads(
      facade,
      { id: "e-1", title: "Stammtisch" },
      [file("a.jpg"), file("b.jpg")],
      uploaded,
    );
    await vi.waitFor(() =>
      expect(kinds()).toEqual(["a.jpg:done", "b.jpg:failed"]),
    );
    expect(uploaded).toHaveBeenCalledTimes(1);
    expect(currentPhotoUploads()[0]?.eventTitle).toBe("Stammtisch");
  });

  it("keeps a photo waiting until its upload starts", async () => {
    let progress: UploadProgress | undefined;
    let end = (_outcome: UploadOutcome) => {};
    const facade = {
      upload: (_eventId: string, _file: File, given: UploadProgress) => {
        progress = given;
        return new Promise<UploadOutcome>((resolve) => {
          end = resolve;
        });
      },
    } as unknown as PhotosFacade;
    startPhotoUploads(
      facade,
      { id: "e-3", title: "Convent" },
      [file("d.jpg")],
      () => {},
    );
    expect(kinds()).toEqual(["d.jpg:waiting"]);
    progress?.onStart();
    expect(kinds()).toEqual(["d.jpg:sending"]);
    end({ kind: "unreachable" });
    await vi.waitFor(() =>
      expect(currentPhotoUploads()[0]?.status).toEqual({
        kind: "failed",
        problem: "failed",
      }),
    );
  });

  it("counts only the new photos once the last ones finished", async () => {
    startPhotoUploads(
      facadeWith(["uploaded"]),
      { id: "e-2", title: "Kneipe" },
      [file("c.jpg")],
      () => {},
    );
    await vi.waitFor(() => expect(kinds()).toEqual(["c.jpg:done"]));
    clearFinishedUploads();
    expect(currentPhotoUploads()).toEqual([]);
  });
});
