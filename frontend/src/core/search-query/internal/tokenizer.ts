/**
 * A part of a query as written, before keywords are recognized. start
 * and end are UTF-16 offsets into the query; end is exclusive. A leading
 * "-" belongs to the part and sets negated.
 */
export type Lexeme =
  | { readonly type: "or"; readonly start: number; readonly end: number }
  | {
      readonly type: "phrase";
      readonly start: number;
      readonly end: number;
      readonly negated: boolean;
      readonly text: string;
    }
  | {
      readonly type: "word";
      readonly start: number;
      readonly end: number;
      readonly negated: boolean;
      /** The word without its leading "-". */
      readonly text: string;
      /**
       * For a word with a colon after at least one character: the part
       * before the first colon and the value after it, without quotes,
       * such as semester:"WS 2025/26".
       */
      readonly colon?: { readonly name: string; readonly value: string };
    };

const isSpace = (character: string | undefined): boolean =>
  character !== undefined && /\s/u.test(character);

/**
 * Splits a query into words, "phrases", and OR. Whitespace separates
 * parts; a value after a colon may be quoted and then contains spaces.
 * Only OR in capitals is the operator. A quote that is never closed runs
 * to the end, so a query being typed stays readable.
 */
export function tokenize(text: string): Lexeme[] {
  const lexemes: Lexeme[] = [];
  let index = 0;
  while (index < text.length) {
    if (isSpace(text[index])) {
      index++;
      continue;
    }
    const start = index;
    let negated = false;
    if (text[index] === "-") {
      if (index + 1 >= text.length || isSpace(text[index + 1])) {
        index++;
        continue;
      }
      negated = true;
      index++;
    }
    if (text[index] === '"') {
      const close = text.indexOf('"', index + 1);
      const end = close === -1 ? text.length : close + 1;
      const phrase = text
        .slice(index + 1, close === -1 ? text.length : close)
        .trim();
      if (phrase !== "") {
        lexemes.push({ type: "phrase", start, end, negated, text: phrase });
      }
      index = end;
      continue;
    }
    const wordStart = index;
    let colon = -1;
    let quotedEnd = -1;
    let quotedValue = "";
    while (index < text.length && !isSpace(text[index])) {
      if (text[index] === ":" && colon === -1) {
        colon = index;
        if (text[index + 1] === '"' && index > wordStart) {
          const close = text.indexOf('"', index + 2);
          quotedValue = text.slice(
            index + 2,
            close === -1 ? text.length : close,
          );
          quotedEnd = close === -1 ? text.length : close + 1;
          break;
        }
      }
      index++;
    }
    if (quotedEnd !== -1) {
      lexemes.push({
        type: "word",
        start,
        end: quotedEnd,
        negated,
        text: text.slice(wordStart, quotedEnd),
        colon: {
          name: text.slice(wordStart, colon),
          value: quotedValue.trim(),
        },
      });
      index = quotedEnd;
      continue;
    }
    const word = text.slice(wordStart, index);
    if (!negated && word === "OR") {
      lexemes.push({ type: "or", start, end: index });
      continue;
    }
    lexemes.push({
      type: "word",
      start,
      end: index,
      negated,
      text: word,
      ...(colon > wordStart
        ? {
            colon: {
              name: text.slice(wordStart, colon),
              value: text.slice(colon + 1, index),
            },
          }
        : {}),
    });
  }
  return lexemes;
}

/**
 * The values of a keyword value: a comma always separates them, also
 * inside quotes (PRD 011); empty ones are left out.
 */
export function readValues(value: string): string[] {
  return value
    .split(",")
    .map((each) => each.trim())
    .filter((each) => each !== "");
}

/**
 * A keyword value as written: quoted when it contains whitespace or is
 * empty. Quotes inside a value cannot be written and are left out.
 */
export function writeValue(value: string): string {
  const plain = value.replaceAll('"', "");
  return plain === "" || /\s/u.test(plain) ? `"${plain}"` : plain;
}
