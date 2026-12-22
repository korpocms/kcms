import { Fragment, type ReactElement } from "react";
import {
  Button,
  Header,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Separator,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  icon,
  items,
  menu,
  popover,
  separator,
  triggers,
} from "../menu/atom-menu.css.ts";
import { active, header, mark } from "./atom-filter-menu.css.ts";

/**
 * One choice of a filter menu, such as which entries a list shows or
 * how it sorts them. defaultId names the default option, the one that
 * counts as unfiltered and that the reset returns to; without it, the
 * first option is the default. Option ids must be unique within their
 * section.
 */
export type FilterMenuSection = {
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
 * list: one choice per section, the chosen option checked, and a last
 * action, reset, whose onReset is to return every section to its default
 * option. While sections are not on their default option, the button is
 * tinted and its label ends with how many, such as "Filter (2)".
 */
export function AtomFilterMenu(props: {
  label: string;
  sections: readonly FilterMenuSection[];
  reset: { label: string; onReset: () => void };
}): ReactElement {
  const changed = props.sections.filter(
    (section) => defaultOf(section) !== section.selectedId,
  ).length;
  const isFiltered = changed > 0;
  return (
    <MenuTrigger>
      <Button className={`${triggers.button} ${isFiltered ? active : ""}`}>
        <svg className={icon} {...glyphSvgProps(glyphs.filter)} />
        {isFiltered ? `${props.label} (${changed})` : props.label}
      </Button>
      <Popover className={popover} placement="bottom end">
        <Menu className={menu} aria-label={props.label}>
          {props.sections.map((section) => (
            <Fragment key={section.id}>
              <MenuSection
                selectionMode="single"
                disallowEmptySelection
                selectedKeys={[key(section.id, section.selectedId)]}
                onSelectionChange={(keys) => {
                  for (const option of section.options) {
                    if (
                      keys !== "all" &&
                      keys.has(key(section.id, option.id))
                    ) {
                      option.onSelect();
                    }
                  }
                }}
              >
                <Header className={header}>{section.title}</Header>
                {section.options.map((option) => (
                  <MenuItem
                    key={option.id}
                    id={key(section.id, option.id)}
                    className={items.default}
                    textValue={option.label}
                  >
                    {({ isSelected }) => (
                      <>
                        <svg
                          className={mark}
                          {...glyphSvgProps(glyphs.check)}
                          visibility={isSelected ? "visible" : "hidden"}
                        />
                        {option.label}
                      </>
                    )}
                  </MenuItem>
                ))}
              </MenuSection>
              <Separator className={separator} />
            </Fragment>
          ))}
          <MenuItem
            id="reset"
            className={items.default}
            onAction={props.reset.onReset}
            isDisabled={!isFiltered}
          >
            {props.reset.label}
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

function defaultOf(section: FilterMenuSection): string | undefined {
  return section.defaultId ?? section.options[0]?.id;
}

function key(sectionId: string, optionId: string): string {
  return `${sectionId}:${optionId}`;
}
