import { describe, expect, it, vi } from "vitest";
import { createEventsFilterStore, parseEventsFilter } from "./events-filter";

describe("the filter of the Veranstaltungen", () => {
  it("starts with what the browser kept, and with all otherwise", () => {
    expect(parseEventsFilter("further")).toBe("further");
    expect(parseEventsFilter("events")).toBe("events");
    expect(parseEventsFilter(null)).toBe("all");
    expect(parseEventsFilter("[object Object]")).toBe("all");
  });

  it("keeps a choice and tells who shows it", () => {
    const write = vi.fn();
    const store = createEventsFilterStore({ read: () => null, write });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.set("further");

    expect(store.get()).toBe("further");
    expect(write).toHaveBeenCalledWith("further");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.set("all");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
