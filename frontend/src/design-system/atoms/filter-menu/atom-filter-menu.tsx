import type { ReactElement } from "react";
import {
  Button,
  CheckboxButton,
  CheckboxField,
  CheckboxGroup,
  Dialog,
  DialogTrigger,
  Label,
  Popover,
  Radio,
  RadioGroup,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { base as buttonBase, roles } from "../button/atom-button.css.ts";
import {
  box,
  checkbox,
  line as checkboxLine,
  mark as checkboxMark,
} from "../checkbox/atom-checkbox.css.ts";
import { icon, popover, triggers } from "../menu/atom-menu.css.ts";
import {
  circle,
  dot,
  label as radioLabel,
  line as radioLine,
  radio,
} from "../radio/atom-radio.css.ts";
import {
  active,
  dialog,
  header,
  group,
  only,
  option,
  options,
} from "./atom-filter-menu.css.ts";

/**
 * One section of a filter menu. A multi section picks which entries a
 * list shows: any number of its options, defaultIds when nothing is
 * filtered, never none. A single section picks one way to show them,
 * such as the grouping or the order; defaultId names its default, the
 * first option without it. Option ids must be unique within their
 * section.
 */
export type FilterMenuSection =
  | {
      readonly kind: "multi";
      readonly id: string;
      readonly title: string;
      readonly selectedIds: readonly string[];
      readonly defaultIds: readonly string[];
      readonly options: readonly {
        readonly id: string;
        readonly label: string;
      }[];
      readonly onChange: (ids: readonly string[]) => void;
    }
  | {
      readonly kind: "single";
      readonly id: string;
      readonly title: string;
      readonly selectedId: string;
      readonly defaultId?: string;
      readonly options: readonly {
        readonly id: string;
        readonly label: string;
        readonly onSelect: () => void;
      }[];
    };

/**
 * A button with a filter icon and the label that opens the filters of a
 * list: checkboxes for each multi section, radio buttons for each single
 * section, and a last action that resets every section to its default.
 * Each checkbox has a button, named by only and shown on hover and focus,
 * that keeps only its option. While sections are not on their default,
 * the button is tinted and its label ends with how many, such as
 * "Filter (2)".
 */
export function AtomFilterMenu(props: {
  label: string;
  only: string;
  sections: readonly FilterMenuSection[];
  reset: { label: string; onReset: () => void };
}): ReactElement {
  const changed = props.sections.filter(isChanged).length;
  const isFiltered = changed > 0;
  return (
    <DialogTrigger>
      <Button className={`${triggers.button} ${isFiltered ? active : ""}`}>
        <svg className={icon} {...glyphSvgProps(glyphs.filter)} />
        {isFiltered ? `${props.label} (${changed})` : props.label}
      </Button>
      <Popover className={popover} placement="bottom end">
        <Dialog className={dialog} aria-label={props.label}>
          {props.sections.map((entry) =>
            entry.kind === "multi" ? (
              <MultiSection key={entry.id} section={entry} only={props.only} />
            ) : (
              <SingleSection key={entry.id} section={entry} />
            ),
          )}
          <Button
            className={`${buttonBase} ${roles.quiet}`}
            onPress={props.reset.onReset}
            isDisabled={!isFiltered}
          >
            {props.reset.label}
          </Button>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

function MultiSection(props: {
  section: Extract<FilterMenuSection, { kind: "multi" }>;
  only: string;
}): ReactElement {
  const { section } = props;
  return (
    <CheckboxGroup
      className={group}
      value={[...section.selectedIds]}
      // An empty filter would show nothing; the last checkbox stays on.
      onChange={(ids) => {
        if (ids.length > 0) {
          section.onChange(ids);
        }
      }}
    >
      <Label className={header}>{section.title}</Label>
      <div className={options}>
        {section.options.map((entry) => (
          <div key={entry.id} className={option}>
            <CheckboxField value={entry.id}>
              <CheckboxButton className={checkbox}>
                {({ isSelected }) => (
                  <>
                    <span className={checkboxLine}>
                      <span className={box}>
                        {isSelected && (
                          <svg
                            className={checkboxMark}
                            {...glyphSvgProps(glyphs.check, "3")}
                          />
                        )}
                      </span>
                    </span>
                    {entry.label}
                  </>
                )}
              </CheckboxButton>
            </CheckboxField>
            {section.options.length > 1 && (
              <Button
                className={only}
                aria-label={`${props.only} ${entry.label}`}
                onPress={() => section.onChange([entry.id])}
              >
                {props.only}
              </Button>
            )}
          </div>
        ))}
      </div>
    </CheckboxGroup>
  );
}

function SingleSection(props: {
  section: Extract<FilterMenuSection, { kind: "single" }>;
}): ReactElement {
  const { section } = props;
  return (
    <RadioGroup
      className={group}
      value={section.selectedId}
      onChange={(id) => {
        section.options.find((entry) => entry.id === id)?.onSelect();
      }}
    >
      <Label className={header}>{section.title}</Label>
      <div className={options}>
        {section.options.map((entry) => (
          <div key={entry.id} className={option}>
            <Radio className={radio} value={entry.id}>
              <span className={radioLine}>
                <span className={circle}>
                  <span className={dot} />
                </span>
              </span>
              <span className={radioLabel}>{entry.label}</span>
            </Radio>
          </div>
        ))}
      </div>
    </RadioGroup>
  );
}

function isChanged(section: FilterMenuSection): boolean {
  switch (section.kind) {
    case "single":
      return (
        (section.defaultId ?? section.options[0]?.id) !== section.selectedId
      );
    case "multi":
      return (
        section.selectedIds.length !== section.defaultIds.length ||
        section.defaultIds.some((id) => !section.selectedIds.includes(id))
      );
  }
}
