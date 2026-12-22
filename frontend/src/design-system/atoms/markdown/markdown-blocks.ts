/**
 * A run of text with its emphasis, or a link to an http, https, or
 * mailto address.
 */
export type MarkdownInline =
  | {
      readonly kind: "text";
      readonly text: string;
      readonly bold: boolean;
      readonly italic: boolean;
    }
  | { readonly kind: "link"; readonly text: string; readonly href: string };

/**
 * A block of Markdown: a heading, a paragraph, a quote, or a bulleted or
 * numbered list.
 */
export type MarkdownBlock =
  | { readonly kind: "heading"; readonly inline: readonly MarkdownInline[] }
  | { readonly kind: "paragraph"; readonly inline: readonly MarkdownInline[] }
  | { readonly kind: "quote"; readonly inline: readonly MarkdownInline[] }
  | {
      readonly kind: "list";
      readonly ordered: boolean;
      readonly items: readonly (readonly MarkdownInline[])[];
    };

const SAFE_HREF = /^(https?:\/\/|mailto:)/i;

/**
 * The blocks of a Markdown text, in the subset KCMS renders: #-headings,
 * paragraphs, > quotes, - and 1. lists, **bold**, *italic*, and
 * [links](https://…). Everything else stays text; HTML is never
 * interpreted.
 */
export function markdownBlocks(source: string): readonly MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let paragraph: string[] = [];
  let quote: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = (): void => {
    if (paragraph.length > 0) {
      blocks.push({ kind: "paragraph", inline: inlineOf(paragraph.join(" ")) });
    }
    if (quote.length > 0) {
      blocks.push({ kind: "quote", inline: inlineOf(quote.join(" ")) });
    }
    if (list !== null) {
      blocks.push({
        kind: "list",
        ordered: list.ordered,
        items: list.items.map(inlineOf),
      });
    }
    paragraph = [];
    quote = [];
    list = null;
  };
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    const quoted = /^>\s?(.*)$/.exec(line);
    if (line === "") {
      flush();
    } else if (heading !== null) {
      flush();
      blocks.push({ kind: "heading", inline: inlineOf(heading[1] ?? "") });
    } else if (bullet !== null || numbered !== null) {
      const ordered = numbered !== null;
      if (list === null || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)?.[1] ?? "");
    } else if (quoted !== null) {
      if (quote.length === 0) {
        flush();
      }
      quote.push(quoted[1] ?? "");
    } else {
      if (list !== null || quote.length > 0) {
        flush();
      }
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

function inlineOf(text: string): readonly MarkdownInline[] {
  const parts: MarkdownInline[] = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) {
      parts.push({
        kind: "text",
        text: text.slice(last, index),
        bold: false,
        italic: false,
      });
    }
    const [whole, label, href, bold, italic] = match;
    if (label !== undefined && href !== undefined) {
      parts.push(
        SAFE_HREF.test(href)
          ? { kind: "link", text: label, href }
          : { kind: "text", text: whole, bold: false, italic: false },
      );
    } else if (bold !== undefined) {
      parts.push({ kind: "text", text: bold, bold: true, italic: false });
    } else {
      parts.push({
        kind: "text",
        text: italic ?? "",
        bold: false,
        italic: true,
      });
    }
    last = index + whole.length;
  }
  if (last < text.length) {
    parts.push({
      kind: "text",
      text: text.slice(last),
      bold: false,
      italic: false,
    });
  }
  return parts;
}
