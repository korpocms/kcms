import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { SearchField } from "react-aria-components";
import { AtomChoiceButton } from "../../atoms/choice-button/atom-choice-button.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomKeyHint } from "../../atoms/key-hint/atom-key-hint.tsx";
import {
  isApplePlatform,
  isCommandKey,
  type ShortcutLabels,
} from "../../atoms/key-hint/platform.ts";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import {
  AtomQueryInput,
  type QueryInputCombobox,
  type QueryInputKey,
  type QueryMark,
} from "../../atoms/query-input/atom-query-input.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomRemovableChip } from "../../atoms/removable-chip/atom-removable-chip.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import {
  field,
  hint as hintRow,
  problemBody,
  problemRow,
} from "./mol-query-field.css.ts";

/**
 * A part of the query that does not apply, such as "status:" without a
 * value: part is its text, which shows as a red chip before the query,
 * and removeLabel names the chip's button. text, below the field, says
 * what is wrong, such as "Hinter status: fehlt der Status. Auf dieser
 * Seite gibt es:"; options, such as the statuses the list knows, replace
 * the part when chosen; link, such as to the global search, goes where
 * the part does apply. A problem of the whole query, such as too many
 * alternatives, has no part and no chip.
 */
export type QueryFieldProblem = {
  readonly id: string;
  readonly part?: string;
  readonly removeLabel?: string;
  readonly onRemove?: () => void;
  readonly text: string;
  readonly options?: readonly {
    readonly id: string;
    readonly label: string;
    readonly onSelect: () => void;
  }[];
  readonly link?: { readonly text: string; readonly href: string };
};

/**
 * A labelled field for a search query above a list, such as one that
 * understands keywords like "semester:". marks colour the parts of the
 * query, such as keywords, and draw a wavy line under a part that cannot
 * be understood. fixedChip, such as the folder that is open, shows as a
 * chip before the query; its button, or Backspace at the start of an
 * empty query, removes it. hint shows below the field as a link, such as
 * to open the same query where more of it is understood. placeholder
 * shows in the empty field, such as an example query. Escape clears
 * the query. Every change calls onQueryChange at once; waiting for the
 * user to stop typing is up to the caller. isLabelHidden keeps the label
 * for assistive technology only, such as in a toolbar whose placeholder
 * names the search. tags, such as the filters that apply, sit before the
 * query and wrap onto further rows; Backspace at the start of an empty
 * query calls onBackspaceAtStart, such as to remove the last of them.
 * problems are parts of the query that do not apply: each shows as a red
 * chip after the tags and explains itself below the field; Backspace at
 * the start of an empty query removes the last of them first.
 *
 * With shortcut, the field owns a keyboard shortcut everywhere on the
 * page: Command plus its key on Apple systems, Ctrl plus its key on all
 * others, such as ⌘F instead of the browser's find. The shortcut focuses
 * the field, and its labels show at the field's end while it has no
 * focus. A field that is hidden, or lies behind an open dialog, leaves
 * the shortcut alone, and so does every field after the first that took
 * it.
 *
 * With combobox, the field controls a list of suggestions; onKey gets the
 * keys that move through it first and returns whether it used the key.
 * onFocusChange tells whether the input has the focus.
 */
export function MolQueryField(props: {
  label: string;
  query: string;
  onQueryChange: (query: string) => void;
  marks: readonly QueryMark[];
  placeholder?: string;
  fixedChip?: {
    readonly label: string;
    readonly removeLabel: string;
    readonly onRemove: () => void;
  };
  hint?: { readonly text: string; readonly href: string };
  isLabelHidden?: boolean;
  tags?: ReactNode;
  problems?: readonly QueryFieldProblem[];
  onBackspaceAtStart?: () => void;
  shortcut?: { readonly key: string; readonly labels: ShortcutLabels };
  combobox?: QueryInputCombobox;
  onKey?: (key: QueryInputKey) => boolean;
  onFocusChange?: (hasFocus: boolean) => void;
}): ReactElement {
  const fixedChip = props.fixedChip;
  const problems = props.problems ?? [];
  const chips = problems.flatMap((problem) =>
    problem.part === undefined ||
    problem.removeLabel === undefined ||
    problem.onRemove === undefined
      ? []
      : [
          {
            id: problem.id,
            part: problem.part,
            removeLabel: problem.removeLabel,
            onRemove: problem.onRemove,
          },
        ],
  );
  const [isApple] = useState(isApplePlatform);
  const [focusRequest, setFocusRequest] = useState(0);
  const fieldRef = useRef<HTMLDivElement>(null);
  const shortcutKey = props.shortcut?.key;
  useEffect(() => {
    if (shortcutKey === undefined) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const element = fieldRef.current;
      if (
        element === null ||
        event.defaultPrevented ||
        event.isComposing ||
        !isCommandKey(event, shortcutKey, isApple) ||
        !isReachable(element)
      ) {
        return;
      }
      event.preventDefault();
      setFocusRequest((request) => request + 1);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcutKey, isApple]);
  const shortcut = props.shortcut;
  return (
    <div className={field} ref={fieldRef}>
      <SearchField
        className={field}
        value={props.query}
        onChange={props.onQueryChange}
        onFocusChange={props.onFocusChange}
      >
        <AtomLabel text={props.label} isHidden={props.isLabelHidden} />
        <AtomQueryInput
          value={props.query}
          marks={props.marks}
          placeholder={props.placeholder}
          focusRequest={focusRequest}
          keyShortcuts={
            shortcut === undefined
              ? undefined
              : `${isApple ? "Meta" : "Control"}+${shortcut.key.toUpperCase()}`
          }
          end={
            shortcut === undefined ? undefined : (
              <AtomKeyHint
                keys={isApple ? shortcut.labels.apple : shortcut.labels.other}
                isDecorative
              />
            )
          }
          start={
            fixedChip === undefined &&
            props.tags === undefined &&
            chips.length === 0 ? undefined : (
              <>
                {fixedChip !== undefined && (
                  <AtomRemovableChip
                    label={fixedChip.label}
                    removeLabel={fixedChip.removeLabel}
                    onRemove={fixedChip.onRemove}
                  />
                )}
                {props.tags}
                {chips.map((chip) => (
                  <AtomRemovableChip
                    key={chip.id}
                    label={chip.part}
                    removeLabel={chip.removeLabel}
                    onRemove={chip.onRemove}
                    isUnapplied
                  />
                ))}
              </>
            )
          }
          combobox={props.combobox}
          onKey={(key) => {
            if (props.onKey?.(key) === true) {
              return true;
            }
            if (key !== "BackspaceAtStart" || props.query !== "") {
              return false;
            }
            const remove =
              chips.at(-1)?.onRemove ??
              props.onBackspaceAtStart ??
              fixedChip?.onRemove;
            remove?.();
            return remove !== undefined;
          }}
        />
      </SearchField>
      {props.hint !== undefined && (
        <div className={hintRow}>
          <AtomIcon glyph={glyphs.info} size="s" color="primary" />
          <AtomLink label={props.hint.text} href={props.hint.href} />
        </div>
      )}
      {problems.map((problem) => (
        <ProblemNote key={problem.id} problem={problem} />
      ))}
    </div>
  );
}

/** What is wrong with a part of the query, with its fixes. */
function ProblemNote(props: { problem: QueryFieldProblem }): ReactElement {
  const { problem } = props;
  return (
    <div className={problemRow}>
      <AtomIcon glyph={glyphs.alertCircle} size="s" color="danger" />
      <div className={problemBody}>
        <AtomText text={problem.text} font="body-small" color="danger" />
        {problem.options?.map((choice) => (
          <AtomChoiceButton
            key={choice.id}
            label={choice.label}
            onPress={choice.onSelect}
          />
        ))}
        {problem.link !== undefined && (
          <AtomLink label={problem.link.text} href={problem.link.href} />
        )}
      </div>
    </div>
  );
}

/**
 * Whether the field can take the focus: shown, and not behind an open
 * dialog, which hides the rest of the page from assistive technology.
 */
function isReachable(element: HTMLElement): boolean {
  return (
    element.getClientRects().length > 0 &&
    element.closest('[aria-hidden="true"], [inert]') === null
  );
}
