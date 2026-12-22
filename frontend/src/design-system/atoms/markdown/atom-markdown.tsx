import type { ReactElement, ReactNode } from "react";
import {
  block,
  emphasis,
  heading,
  link,
  list,
  markdown,
  quote,
  strong,
} from "./atom-markdown.css.ts";
import {
  type MarkdownBlock,
  type MarkdownInline,
  markdownBlocks,
} from "./markdown-blocks.ts";

/**
 * A text written in Markdown, shown formatted: headings, paragraphs,
 * quotes, bulleted and numbered lists, bold, italic, and links to http,
 * https, and mailto addresses. HTML in the text stays text.
 */
export function AtomMarkdown(props: { markdown: string }): ReactElement {
  return (
    <div className={markdown}>
      {markdownBlocks(props.markdown).map((entry, index) =>
        blockOf(entry, `${entry.kind}-${index}`),
      )}
    </div>
  );
}

function blockOf(entry: MarkdownBlock, key: string): ReactElement {
  switch (entry.kind) {
    case "heading":
      return (
        <h3 key={key} className={heading}>
          {inline(entry.inline)}
        </h3>
      );
    case "paragraph":
      return (
        <p key={key} className={block}>
          {inline(entry.inline)}
        </p>
      );
    case "quote":
      return (
        <blockquote key={key} className={quote}>
          {inline(entry.inline)}
        </blockquote>
      );
    case "list": {
      const items = entry.items.map((item, itemIndex) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: list items have no identity besides their place.
        <li key={itemIndex}>{inline(item)}</li>
      ));
      return entry.ordered ? (
        <ol key={key} className={list}>
          {items}
        </ol>
      ) : (
        <ul key={key} className={list}>
          {items}
        </ul>
      );
    }
  }
}

function inline(parts: readonly MarkdownInline[]): ReactNode {
  return parts.map((part, index) => inlineOf(part, `${part.kind}-${index}`));
}

function inlineOf(part: MarkdownInline, key: string): ReactElement {
  switch (part.kind) {
    case "link":
      return (
        <a
          key={key}
          className={link}
          href={part.href}
          rel="noopener noreferrer"
        >
          {part.text}
        </a>
      );
    case "text": {
      const text = part.italic ? (
        <em className={emphasis}>{part.text}</em>
      ) : (
        part.text
      );
      return part.bold ? (
        <strong key={key} className={strong}>
          {text}
        </strong>
      ) : (
        <span key={key}>{text}</span>
      );
    }
  }
}
