import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTransferNoticeStore } from "./transfer-notice";

/** A source whose notice the test shows and hides. */
function source() {
  let isShown = false;
  let notify = () => {};
  return {
    isShown: () => isShown,
    subscribe(listener: () => void) {
      notify = listener;
      return () => {};
    },
    set(next: boolean) {
      isShown = next;
      notify();
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the notice about transfers", () => {
  it("stays long enough to read, however short the wait was", () => {
    const network = source();
    const store = createTransferNoticeStore(network);
    const listener = vi.fn();
    store.subscribe(listener);
    network.set(true);
    expect(store.isShown()).toBe(true);
    vi.advanceTimersByTime(100);
    network.set(false);
    vi.advanceTimersByTime(3899);
    expect(store.isShown()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(store.isShown()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("does not flicker when the wait starts again", () => {
    const network = source();
    const store = createTransferNoticeStore(network);
    const listener = vi.fn();
    store.subscribe(listener);
    network.set(true);
    network.set(false);
    vi.advanceTimersByTime(3000);
    network.set(true);
    vi.advanceTimersByTime(10000);
    expect(store.isShown()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("goes at once after a long wait", () => {
    const network = source();
    const store = createTransferNoticeStore(network);
    network.set(true);
    vi.advanceTimersByTime(10000);
    network.set(false);
    vi.advanceTimersByTime(0);
    expect(store.isShown()).toBe(false);
  });
});
