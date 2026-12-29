import { describe, expect, it } from "vitest";
import { afterLogin, appReturnAddress, returnAddress } from "./addresses";

describe("returnAddress", () => {
  it("accepts paths of this site", () => {
    for (const next of [
      "/",
      "/haus",
      "/haus?view=preview",
      "/app/people?q=Fux%20Max",
      "/app/loginfoo",
      "/content/files/1",
      "/haus?u=https://example.org//x",
    ]) {
      expect(returnAddress(next)).toBe(next);
    }
  });

  it("refuses everything that could lead to another site", () => {
    for (const next of [
      undefined,
      1,
      ["/haus"],
      "",
      "haus",
      "https://example.org/",
      "javascript:alert(1)",
      "//example.org",
      "///example.org",
      "/\\example.org",
      "\\\\example.org",
      "/haus\\..",
      "/\t/example.org",
      "/\n/example.org",
      "\t//example.org",
      " //example.org",
      "/.//example.org",
      "/haus/..//example.org",
    ]) {
      expect(returnAddress(next), String(next)).toBeUndefined();
    }
  });

  it("refuses the login itself", () => {
    for (const next of [
      "/app/login",
      "/app/login?next=/app/login",
      "/app/login/",
      "/app/../app/login",
    ]) {
      expect(returnAddress(next)).toBeUndefined();
    }
  });
});

describe("afterLogin", () => {
  it("keeps addresses of the app in the router and loads public pages", () => {
    expect(afterLogin(appReturnAddress("/people?q=x"))).toEqual({
      href: "/app/people?q=x",
      reloadDocument: false,
    });
    expect(afterLogin("/haus")).toEqual({
      href: "/haus",
      reloadDocument: true,
    });
  });

  it("leads to the overview without an acceptable address", () => {
    for (const next of [undefined, "//example.org", "/app/login"]) {
      expect(afterLogin(next)).toEqual({
        href: "/app/",
        reloadDocument: false,
      });
    }
  });
});
