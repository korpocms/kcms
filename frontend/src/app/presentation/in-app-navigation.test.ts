import { describe, expect, it, vi } from "vitest";
import { isInApp, navigateWith } from "./in-app-navigation";

describe("isInApp", () => {
  it("keeps addresses of the app in the app", () => {
    for (const href of [
      "/app",
      "/app/",
      "/app/people",
      "/app/fotos?q=x",
      "/app#top",
    ]) {
      expect(isInApp(href)).toBe(true);
    }
  });

  it("loads every other address as a page", () => {
    for (const href of [
      "/",
      "/events/kneipe",
      "/content/files/1",
      "/feeds/a.ics",
      "/apple",
      "https://example.org/app/x",
    ]) {
      expect(isInApp(href)).toBe(false);
    }
  });
});

describe("navigateWith", () => {
  it("hands an address of the app to the router", () => {
    const router = { navigate: vi.fn() };
    navigateWith(router)("/app/people");
    expect(router.navigate).toHaveBeenCalledWith({ href: "/app/people" });
  });
});
