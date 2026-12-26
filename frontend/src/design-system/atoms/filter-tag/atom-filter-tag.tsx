import type { ReactElement, ReactNode } from "react";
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
  name,
  popover,
  removeButton,
  removeGlyph,
  statusGlyph,
  tag,
  unappliedName,
  unappliedTag,
  value,
} from "./atom-filter-tag.css.ts";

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
 * as a filter; its panel offers what fixes it.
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
  children: ReactNode;
}): ReactElement {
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
