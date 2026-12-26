import type { ReactElement } from "react";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  bars,
  card,
  close,
  detail,
  glyph,
  hidden,
  open,
  row,
  signs,
  title,
  words,
} from "./atom-progress-card.css.ts";
import type { ProgressCardState } from "./state/progress-card-state.ts";

const SIGNS = {
  running: glyphs.upload,
  done: glyphs.check,
  failed: glyphs.alertCircle,
} as const;

/**
 * A small card that reports work running in the background, such as
 * uploads: a sign for how it stands, a title such as "Lädt hoch: 2 von 6",
 * a detail line, and a bar with the share done, from 0 to 1. A press on
 * the card calls onOpen, such as to show the details; openLabel names
 * that for assistive technology. With close, an × at the end closes the
 * card, such as once the work is done.
 */
export function AtomProgressCard(props: {
  state: ProgressCardState;
  title: string;
  detail: string;
  fraction: number;
  openLabel: string;
  onOpen: () => void;
  close?: { readonly label: string; readonly onClose: () => void };
}): ReactElement {
  return (
    <div className={card}>
      <div className={row}>
        <button type="button" className={open} onClick={props.onOpen}>
          <span className={signs[props.state]}>
            <svg className={glyph} {...glyphSvgProps(SIGNS[props.state])} />
          </span>
          <span className={words}>
            <span className={title}>{props.title}</span>
            <span className={detail}>{props.detail}</span>
          </span>
          <span className={hidden}>{props.openLabel}</span>
        </button>
        {props.close !== undefined && (
          <button
            type="button"
            className={close}
            aria-label={props.close.label}
            onClick={props.close.onClose}
          >
            <svg className={glyph} {...glyphSvgProps(glyphs.close)} />
          </button>
        )}
      </div>
      <progress
        className={bars[props.state]}
        value={Math.min(1, Math.max(0, props.fraction))}
        max={1}
        aria-label={props.title}
      />
    </div>
  );
}
