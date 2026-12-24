import { describe, expect, it } from "vitest";
import { davx5Link } from "./davx5-link";

const PASSWORD = "0123-4567-89ab-cdef-ghjk-mnpq";

describe("davx5Link", () => {
  it("leads to the contacts sync of the host", () => {
    expect(
      davx5Link({
        username: "anna@verein.example",
        password: PASSWORD,
        host: "verein.example",
      }),
    ).toBe(
      "davx5://anna%40verein.example:0123-4567-89ab-cdef-ghjk-mnpq@verein.example/dav/",
    );
  });

  it("keeps the port of the host", () => {
    expect(
      davx5Link({
        username: "anna@verein.example",
        password: PASSWORD,
        host: "localhost:5173",
      }),
    ).toContain("@localhost:5173/dav/");
  });

  it("encodes every character that would end a part of the address", () => {
    const username = "a+b/c:d?e#f%ü@verein.example";
    const url = new URL(
      davx5Link({ username, password: "p@:/ w", host: "verein.example" }),
    );
    expect(url.host).toBe("verein.example");
    expect(url.pathname).toBe("/dav/");
    expect(decodeURIComponent(url.username)).toBe(username);
    expect(decodeURIComponent(url.password)).toBe("p@:/ w");
  });
});
