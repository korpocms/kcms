import { describe, expect, it } from "vitest";
import { tokenize, writeValue } from "./tokenizer";

describe("tokenize", () => {
  it("splits words at any whitespace and keeps their positions", () => {
    expect(tokenize("  Domenik\tWeber ")).toEqual([
      { type: "word", start: 2, end: 9, negated: false, text: "Domenik" },
      { type: "word", start: 10, end: 15, negated: false, text: "Weber" },
    ]);
  });

  it("reads a quoted phrase with its quotes as the token's range", () => {
    expect(tokenize('a "Entwurf  alt" b')).toEqual([
      { type: "word", start: 0, end: 1, negated: false, text: "a" },
      {
        type: "phrase",
        start: 2,
        end: 16,
        negated: false,
        text: "Entwurf  alt",
      },
      { type: "word", start: 17, end: 18, negated: false, text: "b" },
    ]);
  });

  it("runs an unclosed quote to the end while the user types", () => {
    expect(tokenize('"Domenik Web')).toEqual([
      {
        type: "phrase",
        start: 0,
        end: 12,
        negated: false,
        text: "Domenik Web",
      },
    ]);
  });

  it("drops empty phrases and a lone hyphen", () => {
    expect(tokenize('"" - "  "')).toEqual([]);
  });

  it("negates words, phrases, and keywords with a leading hyphen only", () => {
    expect(
      tokenize('-Entwurf -"Entwurf alt" -typ:datei Müller-Lüdenscheidt'),
    ).toEqual([
      { type: "word", start: 0, end: 8, negated: true, text: "Entwurf" },
      { type: "phrase", start: 9, end: 23, negated: true, text: "Entwurf alt" },
      {
        type: "word",
        start: 24,
        end: 34,
        negated: true,
        text: "typ:datei",
        colon: { name: "typ", value: "datei" },
      },
      {
        type: "word",
        start: 35,
        end: 54,
        negated: false,
        text: "Müller-Lüdenscheidt",
      },
    ]);
  });

  it("reads only OR in capitals as the operator", () => {
    expect(
      tokenize("a OR b or c Or d -OR").map((lexeme) => lexeme.type),
    ).toEqual(["word", "or", "word", "word", "word", "word", "word", "word"]);
  });

  it("reads a quoted value with spaces after a colon", () => {
    expect(tokenize('semester:"WS 2025/26" x')).toEqual([
      {
        type: "word",
        start: 0,
        end: 21,
        negated: false,
        text: 'semester:"WS 2025/26"',
        colon: { name: "semester", value: "WS 2025/26" },
      },
      { type: "word", start: 22, end: 23, negated: false, text: "x" },
    ]);
  });

  it("splits at the first colon and keeps the rest in the value", () => {
    expect(tokenize("Protokoll:Entwurf:2")[0]).toMatchObject({
      colon: { name: "Protokoll", value: "Entwurf:2" },
    });
    expect(tokenize("mitglied:")[0]).toMatchObject({
      colon: { name: "mitglied", value: "" },
    });
  });

  it("gives no keyword name to a word starting with a colon", () => {
    expect(tokenize(":x")[0]).toEqual({
      type: "word",
      start: 0,
      end: 2,
      negated: false,
      text: ":x",
    });
  });

  it("counts positions in UTF-16 code units as String.slice does", () => {
    const text = "😀 Weber";
    const [, word] = tokenize(text);
    expect(word && text.slice(word.start, word.end)).toBe("Weber");
  });
});

describe("writeValue", () => {
  it("quotes values with whitespace and empty values", () => {
    expect(writeValue("Fux")).toBe("Fux");
    expect(writeValue("Alter Herr")).toBe('"Alter Herr"');
    expect(writeValue("")).toBe('""');
  });

  it("leaves out quotes inside a value, which cannot be written", () => {
    expect(writeValue('a"b')).toBe("ab");
  });
});
