import type { ReactElement } from "react";
import { guess, highlight, text } from "./atom-highlighted-text.css.ts";

/**
 * A part of a text to emphasise: from start up to, not including, end,
 * counted in UTF-16 code units as JavaScript strings count them.
 */
export type HighlightRange = readonly [start: number, end: number];

/**
 * A text with the parts that matched a search emphasised, such as a name
 * in a list of results. The parts are set in a heavier weight on a tinted
 * background, so they stand out without relying on colour. The text takes
 * its font from where it is placed. Ranges may come in any order and
 * overlap; those outside the text are cut to it. With look "guess", the
 * parts matched only by a guess, such as a word spelled or sounding alike,
 * keep the heavier weight but are underlined with dots instead of tinted.
 */
export function AtomHighlightedText(props: {
  text: string;
  highlights: readonly HighlightRange[];
  look?: "match" | "guess";
}): ReactElement {
  const markClass = props.look === "guess" ? guess : highlight;
  return (
    <span className={text}>
      {segmentsOf(props.text, props.highlights).map((segment) =>
        segment.isHighlighted ? (
          <mark key={segment.start} className={markClass}>
            {segment.text}
          </mark>
        ) : (
          <span key={segment.start}>{segment.text}</span>
        ),
      )}
    </span>
  );
}

type Segment = {
  readonly start: number;
  readonly text: string;
  readonly isHighlighted: boolean;
};

/**
 * Splits the text into plain and highlighted segments: the ranges cut to
 * the text, sorted, and merged where they overlap or touch.
 */
function segmentsOf(
  text: string,
  highlights: readonly HighlightRange[],
): readonly Segment[] {
  const ranges = highlights
    .map(
      ([start, end]) =>
        [
          Math.max(0, Math.min(start, text.length)),
          Math.max(0, Math.min(end, text.length)),
        ] as const,
    )
    .filter(([start, end]) => start < end)
    .sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of ranges) {
    const last = merged.at(-1);
    if (last !== undefined && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  const segments: Segment[] = [];
  let position = 0;
  for (const [start, end] of merged) {
    if (position < start) {
      segments.push({
        start: position,
        text: text.slice(position, start),
        isHighlighted: false,
      });
    }
    segments.push({
      start,
      text: text.slice(start, end),
      isHighlighted: true,
    });
    position = end;
  }
  if (position < text.length || segments.length === 0) {
    segments.push({
      start: position,
      text: text.slice(position),
      isHighlighted: false,
    });
  }
  return segments;
}
