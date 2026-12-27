import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useRef,
  useState,
} from "react";
import {
  Button,
  ButtonContext,
  Dialog,
  DialogTrigger,
  Popover,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  dialog,
  editButton,
  editField,
  name,
  popover,
  removeButton,
  removeGlyph,
  statusGlyph,
  tag,
  unappliedName,
  unappliedTag,
  value,
  valueInput,
} from "./atom-filter-tag.css.ts";

/**
 * A tag's values as text, separated by commas, such as "Fux,*bursch".
 * onChange gets the text while it is typed, but never empty text: the
 * tag is removed instead when it closes empty.
 */
export type FilterTagText = {
  readonly value: string;
  readonly onChange: (text: string) => void;
};

/**
 * A filter that applies until it is removed, shown as its name and value,
 * such as "Semester: WS 2026/27". A press on it opens children, the
 * editor of the filter, in a panel below it; the small button at its end
 * removes the filter. editLabel and removeLabel name the two buttons for
 * assistive technology, such as "Semester ändern" and "Filter Semester
 * entfernen". The caller controls whether the panel is open: Escape and
 * a press outside call onOpenChange with false, and focus returns to the
 * tag. A long value ends in an ellipsis. isUnapplied marks a part that
 * does not apply, such as "status:Fuxx" in a search: name is that part,
 * shown red, dashed, and crossed out without a value, so it never reads
 * as a filter; its panel offers what fixes it. With text, an open tag
 * is edited in place: the cursor stands in its values while the panel
 * stays open below, Enter, Escape, or leaving the tag and its panel
 * close it, and Arrow Down moves into the panel. Without children, such
 * as in the global search, which has no filter menu, the tag is edited in
 * place without a panel.
 */
export function AtomFilterTag(props: {
  name: string;
  value: string;
  isUnapplied?: boolean;
  editLabel: string;
  removeLabel: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onRemove: () => void;
  text?: FilterTagText;
  children: ReactNode;
}): ReactElement {
  if (props.isOpen && props.text !== undefined && props.isUnapplied !== true) {
    return <EditedTag {...props} text={props.text} />;
  }
  return (
    <span className={props.isUnapplied === true ? unappliedTag : tag}>
      {/* A field around the tag, such as a search field, must not turn
          the buttons into its own, such as its clear button. */}
      <ButtonContext.Provider value={null}>
        <DialogTrigger isOpen={props.isOpen} onOpenChange={props.onOpenChange}>
          {/* The name starts with the visible text, so speech input finds
              the tag by what it shows. */}
          {props.isUnapplied === true ? (
            <Button
              className={editButton}
              aria-label={`${props.name}, ${props.editLabel}`}
            >
              <svg
                className={statusGlyph}
                {...glyphSvgProps(glyphs.alertCircle)}
              />
              <span className={unappliedName} title={props.name}>
                {props.name}
              </span>
            </Button>
          ) : (
            <Button
              className={editButton}
              aria-label={`${props.name}: ${props.value}, ${props.editLabel}`}
            >
              <span className={name}>{`${props.name}:`}</span>{" "}
              <span className={value} title={props.value}>
                {props.value}
              </span>
            </Button>
          )}
          <Popover className={popover} placement="bottom start">
            <Dialog className={dialog} aria-label={props.editLabel}>
              {props.children}
            </Dialog>
          </Popover>
        </DialogTrigger>
        <Button
          className={removeButton}
          aria-label={props.removeLabel}
          onPress={props.onRemove}
        >
          <svg className={removeGlyph} {...glyphSvgProps(glyphs.close)} />
        </Button>
      </ButtonContext.Provider>
    </span>
  );
}

/** The values without spaces around commas or empty ones, to compare. */
const valuesOf = (text: string): string =>
  text
    .split(",")
    .map((each) => each.trim())
    .filter((each) => each !== "")
    .join(",");

function EditedTag(props: {
  name: string;
  editLabel: string;
  removeLabel: string;
  onOpenChange: (isOpen: boolean) => void;
  onRemove: () => void;
  text: FilterTagText;
  children: ReactNode;
}): ReactElement {
  const tagRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(props.text.value);
  const [seen, setSeen] = useState(props.text.value);
  // A tick in the panel changes the values; the text follows unless it
  // already means them, so "Fux," keeps its comma while it is typed.
  if (seen !== props.text.value) {
    setSeen(props.text.value);
    if (valuesOf(draft) !== valuesOf(props.text.value)) {
      setDraft(props.text.value);
    }
  }
  const close = (): void => {
    if (valuesOf(draft) === "") {
      props.onRemove();
    }
    props.onOpenChange(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      panelRef.current
        ?.querySelector<HTMLElement>("input, button, [tabindex='0']")
        ?.focus();
    }
  };
  // Focus events bubble through the panel's portal, so one handler sees
  // focus leave both the tag and its panel.
  const onBlur = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    if (
      !(next instanceof Node) ||
      !(tagRef.current?.contains(next) || panelRef.current?.contains(next))
    ) {
      close();
    }
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: onBlur only tracks where the focus goes; the input and buttons inside take the interaction.
    <span ref={tagRef} className={tag} onBlur={onBlur}>
      <ButtonContext.Provider value={null}>
        <label className={editField}>
          <span className={name}>{`${props.name}:`}</span>
          <input
            className={valueInput}
            aria-label={`${props.name}, ${props.editLabel}`}
            value={draft}
            // biome-ignore lint/a11y/noAutofocus: the user opened the tag to type in it.
            autoFocus
            onFocus={(event) =>
              event.currentTarget.setSelectionRange(draft.length, draft.length)
            }
            onChange={(event) => {
              setDraft(event.target.value);
              if (valuesOf(event.target.value) !== "") {
                props.text.onChange(event.target.value);
              }
            }}
            onKeyDown={onKeyDown}
          />
        </label>
        <Button
          className={removeButton}
          aria-label={props.removeLabel}
          onPress={props.onRemove}
        >
          <svg className={removeGlyph} {...glyphSvgProps(glyphs.close)} />
        </Button>
      </ButtonContext.Provider>
      {/* Non-modal, so the cursor stays in the tag while the panel shows
          what the text means; a tag without children has no panel. */}
      {props.children !== undefined && props.children !== null && (
        <Popover
          className={popover}
          triggerRef={tagRef}
          isOpen
          isNonModal
          placement="bottom start"
        >
          <div ref={panelRef} className={dialog}>
            {props.children}
          </div>
        </Popover>
      )}
    </span>
  );
}
