import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Input } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  appearances,
  content,
  end,
  icon,
  input,
  inputs,
  layers,
  marks as markStyles,
  overlay,
  overlays,
  start,
} from "./atom-query-input.css.ts";
import type { QueryInputAppearanceRole } from "./roles/query-input-appearance-role.ts";
import type { QueryMarkRole } from "./roles/query-mark-role.ts";

/**
 * A marked part of a query: from start up to, not including, end, in
 * UTF-16 code units, and what the part is.
 */
export type QueryMark = {
  readonly start: number;
  readonly end: number;
  readonly kind: QueryMarkRole;
};

/**
 * A key the input reports to the component around it, so it can move
 * through a list of results: ShiftTab is Tab with Shift held, and
 * BackspaceAtStart is Backspace with the caret at the start of the input
 * and nothing selected.
 */
export type QueryInputKey =
  | "ArrowUp"
  | "ArrowDown"
  | "Enter"
  | "Tab"
  | "ShiftTab"
  | "BackspaceAtStart";

/**
 * How the input controls a list of options as a combobox: the ID of the
 * list while it is shown, and the ID of the option that Enter would open.
 * Focus stays in the input; assistive technology reads the active option.
 */
export type QueryInputCombobox = {
  readonly listId: string | null;
  readonly activeId: string | null;
};

/**
 * The input of a search query with a magnifier at its start. The marks
 * colour parts of the query, such as the keywords of filters, and draw a
 * wavy line under a part that cannot be understood; the input itself
 * stays plain text for assistive technology, which reads the problem from
 * the message shown with it. start, such as a chip of a fixed filter,
 * sits before the text. end, such as the hint of a keyboard shortcut,
 * sits at the end while the input has no focus, on devices with a
 * pointer that hovers; keyShortcuts names the shortcut for assistive
 * technology, such as "Meta+F".
 *
 * Inside a search field it takes its value, label, and Escape to clear
 * from the field; value is still needed to draw the marks. On its own it
 * needs accessibleLabel and onChange. With combobox it controls a list of
 * options; onKey receives the keys that move through it and returns
 * whether it used the key, which then does nothing else. Each change of
 * focusRequest focuses the input with the caret at its end, such as after
 * a press on a chip added text to it.
 */
export function AtomQueryInput(props: {
  value: string;
  marks: readonly QueryMark[];
  appearance?: QueryInputAppearanceRole;
  start?: ReactNode;
  end?: ReactNode;
  keyShortcuts?: string;
  accessibleLabel?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
  onKey?: (key: QueryInputKey) => boolean;
  combobox?: QueryInputCombobox;
  autoFocus?: boolean;
  focusRequest?: number;
}): ReactElement {
  const appearance = props.appearance ?? "field";
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const syncScroll = () => {
    const element = inputRef.current;
    const marks = overlayRef.current;
    if (element !== null && marks !== null) {
      marks.scrollLeft = element.scrollLeft;
    }
  };
  // The marks follow the text after every render, such as a new value.
  useLayoutEffect(syncScroll);

  // Focuses in an effect rather than with the autoFocus attribute, so a
  // dialog around the input, which focuses itself in its own effect, does
  // not take the focus back.
  const [autoFocus] = useState(props.autoFocus === true);
  const focusRequest = props.focusRequest;
  useEffect(() => {
    const element = inputRef.current;
    if (element === null || (!autoFocus && (focusRequest ?? 0) === 0)) {
      return;
    }
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
  }, [autoFocus, focusRequest]);

  const onKey = props.onKey;
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (onKey === undefined || event.nativeEvent.isComposing) {
      return;
    }
    const key = keyOf(event);
    if (key !== null && onKey(key)) {
      event.preventDefault();
    }
  };
  const combobox = props.combobox;
  const onChange = props.onChange;

  return (
    <div className={appearances[appearance]}>
      <svg className={icon} {...glyphSvgProps(glyphs.search)} />
      <div className={content}>
        {props.start !== undefined && (
          <span className={start}>{props.start}</span>
        )}
        <div className={layers}>
          <Input
            ref={inputRef}
            className={`${input} ${inputs[appearance]}`}
            value={onChange === undefined ? undefined : props.value}
            onChange={
              onChange === undefined
                ? undefined
                : (event) => onChange(event.currentTarget.value)
            }
            aria-label={props.accessibleLabel}
            aria-keyshortcuts={props.keyShortcuts}
            placeholder={props.placeholder}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            onKeyDown={onKeyDown}
            onScroll={syncScroll}
            onSelect={syncScroll}
            role={combobox === undefined ? undefined : "combobox"}
            aria-autocomplete={combobox === undefined ? undefined : "list"}
            aria-expanded={
              combobox === undefined ? undefined : combobox.listId !== null
            }
            aria-controls={combobox?.listId ?? undefined}
            aria-activedescendant={combobox?.activeId ?? undefined}
          />
          <div
            ref={overlayRef}
            className={`${overlay} ${overlays[appearance]}`}
            aria-hidden="true"
          >
            {segmentsOf(props.value, props.marks).map((segment) =>
              segment.kind === null ? (
                <span key={segment.start}>{segment.text}</span>
              ) : (
                <span key={segment.start} className={markStyles[segment.kind]}>
                  {segment.text}
                </span>
              ),
            )}
          </div>
        </div>
      </div>
      {props.end !== undefined && <span className={end}>{props.end}</span>}
    </div>
  );
}

function keyOf(event: KeyboardEvent<HTMLInputElement>): QueryInputKey | null {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return null;
  }
  switch (event.key) {
    case "ArrowUp":
    case "ArrowDown":
    case "Enter":
      return event.shiftKey ? null : event.key;
    case "Tab":
      return event.shiftKey ? "ShiftTab" : "Tab";
    case "Backspace": {
      const element = event.currentTarget;
      return element.selectionStart === 0 && element.selectionEnd === 0
        ? "BackspaceAtStart"
        : null;
    }
    default:
      return null;
  }
}

type Segment = {
  readonly start: number;
  readonly text: string;
  readonly kind: QueryMarkRole | null;
};

/**
 * Splits the query into plain and marked segments. Marks are cut to the
 * text; where marks overlap, the earlier one wins.
 */
function segmentsOf(
  text: string,
  marks: readonly QueryMark[],
): readonly Segment[] {
  const sorted = marks
    .map((mark) => ({
      start: Math.max(0, Math.min(mark.start, text.length)),
      end: Math.max(0, Math.min(mark.end, text.length)),
      kind: mark.kind,
    }))
    .filter((mark) => mark.start < mark.end)
    .sort((a, b) => a.start - b.start);
  const segments: Segment[] = [];
  let position = 0;
  for (const mark of sorted) {
    const from = Math.max(mark.start, position);
    if (from >= mark.end) {
      continue;
    }
    if (position < from) {
      segments.push({
        start: position,
        text: text.slice(position, from),
        kind: null,
      });
    }
    segments.push({
      start: from,
      text: text.slice(from, mark.end),
      kind: mark.kind,
    });
    position = mark.end;
  }
  if (position < text.length) {
    segments.push({ start: position, text: text.slice(position), kind: null });
  }
  return segments;
}
