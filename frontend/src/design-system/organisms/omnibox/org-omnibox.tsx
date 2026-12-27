import { type ReactElement, useEffect, useId, useState } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomCodeChip } from "../../atoms/code-chip/atom-code-chip.tsx";
import { AtomCommandDialog } from "../../atoms/command-dialog/atom-command-dialog.tsx";
import {
  AtomHighlightedText,
  type HighlightRange,
} from "../../atoms/highlighted-text/atom-highlighted-text.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomKeyHint } from "../../atoms/key-hint/atom-key-hint.tsx";
import { AtomOptionGroup } from "../../atoms/option-group/atom-option-group.tsx";
import { AtomFilterTag } from "../../atoms/filter-tag/atom-filter-tag.tsx";
import {
  AtomQueryInput,
  type QueryInputKey,
  type QueryMark,
} from "../../atoms/query-input/atom-query-input.tsx";
import { AtomResultOption } from "../../atoms/result-option/atom-result-option.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { MolNotice } from "../../molecules/notice/mol-notice.tsx";
import {
  body,
  cancel,
  chips,
  example as exampleBox,
  exampleText,
  footer as footerBar,
  footerHint,
  footerSpacer,
  header,
  hintGroup,
  inputBox,
  list,
  message,
  panel,
  placeholderRow,
  placeholders,
  problem as problemBox,
  problemText,
  sectionNote,
} from "./org-omnibox.css.ts";
import type { OmniboxState } from "./state/omnibox-state.ts";

/**
 * A detail of a result, such as its kind or date: a text, or a text with
 * the parts that matched emphasised, such as a nickname.
 */
export type OmniboxDetail =
  | string
  | { readonly text: string; readonly highlights: readonly HighlightRange[] };

/**
 * A result: its title with the parts that matched emphasised, details
 * such as its kind and date, and the page it opens. isGuess says that the
 * result matched only by a guess, such as a word spelled or sounding
 * alike; its highlights then show in the guess look.
 */
export type OmniboxItem = {
  readonly id: string;
  readonly title: string;
  readonly details: readonly OmniboxDetail[];
  readonly highlights: readonly HighlightRange[];
  readonly isGuess?: boolean;
  readonly href: string;
};

/**
 * A group of results, such as of one kind: its title, the number of all
 * results it stands for, which may be more than it shows, an optional
 * glyph for its results, and a link to all of them. note, such as that
 * the group could not be searched right now, stands under the title.
 */
export type OmniboxSection = {
  readonly id: string;
  readonly title: string;
  readonly total: number;
  readonly glyph?: IconGlyph;
  readonly items: readonly OmniboxItem[];
  readonly more?: { readonly label: string; readonly href: string };
  readonly note?: string;
};

/**
 * Chips that add a piece of a query, such as a keyword, under a title.
 * label is what the chip shows; insert is what a press adds.
 */
export type OmniboxHints = {
  readonly title: string;
  readonly chips: readonly {
    readonly label: string;
    readonly insert: string;
  }[];
};

/**
 * What the keys in the footer do: the arrows move, Enter opens, Tab goes
 * to the next group, and Escape closes.
 */
export type OmniboxFooterLabels = {
  readonly move: string;
  readonly open: string;
  readonly nextSection: string;
  readonly close: string;
};

/**
 * The texts of the states of the omnibox: loading for assistive
 * technology while results are on their way, failed when they could not
 * be loaded, nothing when no result fits, and cancel for the button that
 * closes it on a phone.
 */
export type OmniboxMessages = {
  readonly loading: string;
  readonly failed: string;
  readonly nothing: string;
  readonly cancel: string;
};

/**
 * A part of the query that cannot be understood: what is wrong, an
 * optional detail such as the likely meant spelling, and a fix to apply.
 */
export type OmniboxProblem = {
  readonly title: string;
  readonly detail?: string;
  readonly fix?: { readonly label: string; readonly onPress: () => void };
};

/**
 * A filter of the query shown as a tag before it: the keyword and values
 * as typed, whether it is excluded, and its values as text to edit in
 * place, with the actions that write them back and remove it.
 */
export type OmniboxTag = {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly isNegated: boolean;
  readonly text: {
    readonly value: string;
    readonly onChange: (text: string) => void;
  };
  readonly onRemove: () => void;
};

/** The words of the tags: their buttons by name, and "nicht" for exclusion. */
export type OmniboxTagLabels = {
  readonly edit: (name: string) => string;
  readonly remove: (name: string) => string;
  readonly not: string;
};

/**
 * A search over everything in a dialog, opened from anywhere, such as by
 * a shortcut. The query is typed at the top; marks colour its parts, such
 * as keywords. Below it, the results come in sections, each with a title
 * and the number of all its results, and each result is a link. best
 * names the result that fits best: it is set apart and active first, so
 * put it first. A section's more links to all of its results.
 *
 * The focus stays in the query. The arrows move the active result across
 * all sections, Enter opens it, Tab and Shift+Tab go to the first result
 * of the next or the previous section, and Escape closes the dialog. A
 * pressed link closes it too. The query and the results form a combobox
 * for assistive technology.
 *
 * While idle, hints offer chips that add pieces of a query, such as
 * keywords, through onInsert, and example shows a query to try. problem
 * explains a part of the query that cannot be understood. On a phone the
 * dialog fills the screen with a cancel button beside the query, and the
 * footer with the keys is left out. All text comes from the props.
 *
 * tags, such as the filters typed, sit before the query; a press edits a
 * tag's values in place, × or Backspace at the start of the empty query
 * removes it. The query then holds only the rest.
 */
export function OrgOmnibox(props: {
  label: string;
  placeholder: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  query: string;
  onQueryChange: (query: string) => void;
  onInsert: (text: string) => void;
  marks: readonly QueryMark[];
  sections: readonly OmniboxSection[];
  best?: string;
  hints?: readonly OmniboxHints[];
  example?: { readonly text: string; readonly query: string };
  problem?: OmniboxProblem;
  status: OmniboxState;
  messages: OmniboxMessages;
  footer: OmniboxFooterLabels;
  tags?: readonly OmniboxTag[] | undefined;
  tagLabels?: OmniboxTagLabels;
}): ReactElement {
  return (
    <AtomCommandDialog
      label={props.label}
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
    >
      <OmniboxPanel {...props} />
    </AtomCommandDialog>
  );
}

/**
 * An option of the list: a result, or the link to all results of a
 * section.
 */
type Option = {
  readonly key: string;
  readonly domId: string;
  readonly sectionIndex: number;
  readonly itemId: string | null;
};

function OmniboxPanel(props: Parameters<typeof OrgOmnibox>[0]): ReactElement {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const sections = props.sections.filter(
    (section) =>
      section.items.length > 0 ||
      section.more !== undefined ||
      section.note !== undefined,
  );
  const options = optionsOf(sections, baseId);
  const defaultKey =
    options.find(
      (option) => props.best !== undefined && option.itemId === props.best,
    )?.key ??
    options[0]?.key ??
    null;
  // The active option resets with every new query, to the best result.
  const [chosen, setChosen] = useState<{
    readonly key: string;
    readonly query: string;
  } | null>(null);
  const activeKey =
    chosen !== null &&
    chosen.query === props.query &&
    options.some((option) => option.key === chosen.key)
      ? chosen.key
      : defaultKey;
  const active = options.find((option) => option.key === activeKey) ?? null;
  const activate = (key: string) => setChosen({ key, query: props.query });
  const [focusRequest, setFocusRequest] = useState(0);
  const [openTag, setOpenTag] = useState<string | null>(null);

  const activeDomId = active?.domId ?? null;
  useEffect(() => {
    if (activeDomId !== null) {
      document
        .getElementById(activeDomId)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [activeDomId]);

  const showsList =
    sections.length > 0 &&
    (props.status === "ready" || props.status === "loading");

  const onKey = (key: QueryInputKey): boolean => {
    if (!showsList || options.length === 0) {
      return false;
    }
    const index = active === null ? -1 : options.indexOf(active);
    switch (key) {
      case "ArrowDown":
        activate(options[(index + 1) % options.length]?.key ?? "");
        return true;
      case "ArrowUp":
        activate(
          options[(index - 1 + options.length) % options.length]?.key ?? "",
        );
        return true;
      case "Enter":
        if (active === null) {
          return false;
        }
        document.getElementById(active.domId)?.click();
        return true;
      case "Tab":
      case "ShiftTab": {
        const section = (active?.sectionIndex ?? -1) + (key === "Tab" ? 1 : -1);
        const first = options.find((option) => option.sectionIndex === section);
        if (first === undefined) {
          return false;
        }
        activate(first.key);
        return true;
      }
      case "BackspaceAtStart":
        props.tags?.at(-1)?.onRemove();
        return props.tags !== undefined && props.tags.length > 0;
    }
  };

  // The included and the excluded tag of one filter need different names.
  const named = (tag: OmniboxTag) =>
    tag.isNegated ? `${tag.name} (${props.tagLabels?.not ?? ""})` : tag.name;

  const insert = (text: string) => {
    props.onInsert(text);
    setFocusRequest((count) => count + 1);
  };

  return (
    <div className={panel}>
      <div className={header}>
        <div className={inputBox}>
          {props.tagLabels !== undefined &&
            props.tags?.map((tag) => (
              <AtomFilterTag
                key={tag.id}
                name={tag.name}
                value={
                  tag.isNegated
                    ? `${props.tagLabels?.not ?? ""} ${tag.value}`
                    : tag.value
                }
                editLabel={props.tagLabels?.edit(named(tag)) ?? tag.name}
                removeLabel={props.tagLabels?.remove(named(tag)) ?? tag.name}
                isOpen={openTag === tag.id}
                onOpenChange={(isOpen) => setOpenTag(isOpen ? tag.id : null)}
                onRemove={tag.onRemove}
                text={tag.text}
              >
                {null}
              </AtomFilterTag>
            ))}
          <AtomQueryInput
            appearance="plain"
            value={props.query}
            marks={props.marks}
            accessibleLabel={props.label}
            placeholder={props.placeholder}
            onChange={props.onQueryChange}
            onKey={onKey}
            combobox={{
              listId: showsList ? listId : null,
              activeId: showsList ? activeDomId : null,
            }}
            autoFocus
            focusRequest={focusRequest}
          />
        </div>
        <div className={cancel}>
          <AtomButton
            label={props.messages.cancel}
            appearance="quiet"
            onPress={() => props.onOpenChange(false)}
          />
        </div>
      </div>
      <div className={body}>
        {props.problem !== undefined && <Problem problem={props.problem} />}
        <Content
          {...props}
          sections={sections}
          showsList={showsList}
          listId={listId}
          options={options}
          activeKey={activeKey}
          onActivate={activate}
          onInsert={insert}
        />
      </div>
      <div className={footerBar}>
        <FooterHint keys="↑↓" label={props.footer.move} />
        <FooterHint keys="↵" label={props.footer.open} />
        <FooterHint keys="Tab" label={props.footer.nextSection} />
        <div className={footerSpacer} />
        <FooterHint keys="Esc" label={props.footer.close} />
      </div>
    </div>
  );
}

function Content(
  props: Parameters<typeof OrgOmnibox>[0] & {
    readonly showsList: boolean;
    readonly listId: string;
    readonly options: readonly Option[];
    readonly activeKey: string | null;
    readonly onActivate: (key: string) => void;
  },
): ReactElement {
  if (props.showsList) {
    return (
      <ResultList
        listId={props.listId}
        label={props.label}
        sections={props.sections}
        best={props.best}
        options={props.options}
        activeKey={props.activeKey}
        isBusy={props.status === "loading"}
        onActivate={props.onActivate}
      />
    );
  }
  switch (props.status) {
    case "idle":
      return (
        <Hints
          hints={props.hints ?? []}
          example={props.example}
          onInsert={props.onInsert}
        />
      );
    case "loading":
      return (
        <div className={placeholders} role="status">
          {[0, 1, 2].map((row) => (
            <div key={row} className={placeholderRow}>
              <AtomSkeleton
                shape="line"
                label={row === 0 ? props.messages.loading : undefined}
              />
            </div>
          ))}
        </div>
      );
    case "failed":
      return <MolNotice text={props.messages.failed} tone="danger" />;
    case "ready":
      return (
        <div className={message} role="status">
          <AtomText text={props.messages.nothing} font="body" color="muted" />
        </div>
      );
  }
}

function ResultList(props: {
  listId: string;
  label: string;
  sections: readonly OmniboxSection[];
  best: string | undefined;
  options: readonly Option[];
  activeKey: string | null;
  isBusy: boolean;
  onActivate: (key: string) => void;
}): ReactElement {
  const domIdOf = (key: string) =>
    props.options.find((option) => option.key === key)?.domId ?? key;
  return (
    <div
      className={list}
      id={props.listId}
      role="listbox"
      aria-label={props.label}
      aria-busy={props.isBusy}
    >
      {props.sections.map((section) => (
        <AtomOptionGroup
          key={section.id}
          title={section.title}
          count={section.total}
        >
          {section.note !== undefined && (
            <div className={sectionNote}>
              <AtomText text={section.note} font="body-small" color="muted" />
            </div>
          )}
          {section.items.map((item) => {
            const key = optionKey(section.id, item.id);
            const look = item.isGuess === true ? "guess" : "match";
            return (
              <AtomResultOption
                key={item.id}
                id={domIdOf(key)}
                href={item.href}
                title={
                  <AtomHighlightedText
                    text={item.title}
                    highlights={item.highlights}
                    look={look}
                  />
                }
                details={item.details.map((detail) =>
                  typeof detail === "string" ? (
                    detail
                  ) : (
                    <AtomHighlightedText
                      key={detail.text}
                      text={detail.text}
                      highlights={detail.highlights}
                      look={look}
                    />
                  ),
                )}
                glyph={section.glyph}
                appearance={item.id === props.best ? "best" : "result"}
                isActive={key === props.activeKey}
                onHover={() => props.onActivate(key)}
              />
            );
          })}
          {section.more !== undefined && (
            <AtomResultOption
              id={domIdOf(moreKey(section.id))}
              href={section.more.href}
              title={section.more.label}
              appearance="more"
              isActive={moreKey(section.id) === props.activeKey}
              onHover={() => props.onActivate(moreKey(section.id))}
            />
          )}
        </AtomOptionGroup>
      ))}
    </div>
  );
}

function Hints(props: {
  hints: readonly OmniboxHints[];
  example: { readonly text: string; readonly query: string } | undefined;
  onInsert: (text: string) => void;
}): ReactElement {
  return (
    <>
      {props.hints.map((group) => (
        <div key={group.title} className={hintGroup}>
          <AtomText text={group.title} font="eyebrow" color="muted" />
          <div className={chips}>
            {group.chips.map((chip) => (
              <AtomCodeChip
                key={chip.label}
                label={chip.label}
                onPress={() => props.onInsert(chip.insert)}
              />
            ))}
          </div>
        </div>
      ))}
      {props.example !== undefined && (
        <div className={exampleBox}>
          <AtomIcon glyph={glyphs.info} size="s" color="primary" />
          <div className={exampleText}>
            <AtomText text={props.example.text} font="body" color="muted" />
            <div className={chips}>
              <AtomCodeChip
                label={props.example.query}
                onPress={() => props.onInsert(props.example?.query ?? "")}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Problem(props: { problem: OmniboxProblem }): ReactElement {
  const fix = props.problem.fix;
  return (
    <div className={problemBox} role="status">
      <AtomIcon glyph={glyphs.alertCircle} size="m" color="danger" />
      <div className={problemText}>
        <AtomText text={props.problem.title} font="body" element="p" />
        {props.problem.detail !== undefined && (
          <AtomText
            text={props.problem.detail}
            font="body-small"
            color="muted"
            element="p"
          />
        )}
      </div>
      {fix !== undefined && (
        <AtomButton
          label={fix.label}
          appearance="secondary"
          onPress={fix.onPress}
        />
      )}
    </div>
  );
}

function FooterHint(props: { keys: string; label: string }): ReactElement {
  return (
    <div className={footerHint}>
      <AtomKeyHint keys={props.keys} />
      <AtomText text={props.label} font="body-small" color="muted" />
    </div>
  );
}

function optionsOf(
  sections: readonly OmniboxSection[],
  baseId: string,
): readonly Option[] {
  const options: Option[] = [];
  sections.forEach((section, sectionIndex) => {
    const entries = [
      ...section.items.map((item) => ({
        key: optionKey(section.id, item.id),
        itemId: item.id,
      })),
      ...(section.more === undefined
        ? []
        : [{ key: moreKey(section.id), itemId: null }]),
    ];
    for (const entry of entries) {
      options.push({
        ...entry,
        domId: `${baseId}-option-${options.length}`,
        sectionIndex,
      });
    }
  });
  return options;
}

function optionKey(sectionId: string, itemId: string): string {
  return JSON.stringify(["item", sectionId, itemId]);
}

function moreKey(sectionId: string): string {
  return JSON.stringify(["more", sectionId]);
}
