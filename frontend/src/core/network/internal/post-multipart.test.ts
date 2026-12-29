import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { postMultipart } from "./post-multipart";

/** The parts of XMLHttpRequest that postMultipart uses. */
class FakeRequest extends EventTarget {
  static last: FakeRequest;
  readonly upload = new EventTarget();
  readonly open = vi.fn();
  readonly setRequestHeader = vi.fn();
  readonly send = vi.fn();
  readonly abort = vi.fn(() => this.end("abort"));
  readonly status = 200;
  readonly statusText = "OK";
  readonly responseText = '{"id":"1"}';
  responseType = "";

  constructor() {
    super();
    FakeRequest.last = this;
  }

  getResponseHeader(name: string): string | null {
    return name === "Retry-After" ? "3" : null;
  }

  end(event: "load" | "error" | "abort"): void {
    this.dispatchEvent(new Event(event));
    this.dispatchEvent(new Event("loadend"));
  }
}

beforeEach(() => {
  vi.stubGlobal("XMLHttpRequest", FakeRequest);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("postMultipart", () => {
  it("answers with the status, the headers, and the JSON", async () => {
    const answer = postMultipart(
      "/api/v1/x.upload",
      new FormData(),
      new AbortController().signal,
    );
    FakeRequest.last.end("load");
    const response = await answer;
    expect(response).toMatchObject({ status: 200, body: { id: "1" } });
    expect(response.header("Retry-After")).toBe("3");
  });

  it("aborts the upload when the signal aborts", async () => {
    const controller = new AbortController();
    const answer = postMultipart("/x", new FormData(), controller.signal);
    controller.abort();
    await expect(answer).rejects.toThrow("was aborted");
    expect(FakeRequest.last.abort).toHaveBeenCalledTimes(1);
  });

  it("forgets the signal when the upload ends", async () => {
    const controller = new AbortController();
    const answer = postMultipart("/x", new FormData(), controller.signal);
    FakeRequest.last.end("load");
    await answer;
    controller.abort();
    expect(FakeRequest.last.abort).not.toHaveBeenCalled();
  });
});
