import type { ReactElement } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  type DataSectionRecord,
  recordMark,
} from "../data-section/org-data-section.tsx";
import {
  empty,
  entry,
  entryHeader,
  entryList,
  header,
  name,
  nameRow,
  section,
  step,
  stepList,
  stepText,
  summary,
} from "./org-history-section.css.ts";

/**
 * One dated step of an entry: its date already written, such as
 * "WS 2014/15", what happened, and an optional note. Several steps may
 * share a date.
 */
export type HistoryStep = {
  readonly date: string;
  readonly title: string;
  readonly note?: string;
};

/**
 * One entry of a history section: a record, the period it covers as a
 * text, which may be empty, and its steps in the order given. badge marks
 * a status, such as that it is over; action, such as editing, belongs to
 * this entry alone, and assistive technology reads it with the record's
 * name.
 */
export type HistoryEntry = {
  readonly id: string;
  readonly record: DataSectionRecord;
  readonly period: string;
  readonly badge?: string;
  readonly steps: readonly HistoryStep[];
  readonly action?: { readonly label: string; readonly onPress: () => void };
};

/**
 * A titled card that lists records read-only, each with its mark, its
 * period, and the dated steps of its history below it. Without entries it
 * shows the empty text. With action, a quiet button at the end of the
 * title row does something for the whole section, such as adding an entry.
 */
export function OrgHistorySection(props: {
  title: string;
  entries: readonly HistoryEntry[];
  emptyText: string;
  action?: { label: string; onPress: () => void };
}): ReactElement {
  const level = useSectionLevel();
  return (
    <section className={section}>
      <div className={header}>
        <AtomText
          text={props.title}
          font="label"
          element={`h${level}` as const}
        />
        {props.action !== undefined && (
          <AtomButton
            label={props.action.label}
            appearance="quiet"
            onPress={props.action.onPress}
          />
        )}
      </div>
      {props.entries.length === 0 ? (
        <div className={empty}>
          <AtomText text={props.emptyText} font="body" color="muted" />
        </div>
      ) : (
        <ul className={entryList}>
          {props.entries.map((item) => (
            <li key={item.id} className={entry}>
              <EntryHeader entry={item} />
              {item.steps.length > 0 && <Steps steps={item.steps} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EntryHeader(props: { entry: HistoryEntry }): ReactElement {
  const level = useSectionLevel();
  const { record, period, badge, action } = props.entry;
  return (
    <div className={entryHeader}>
      {recordMark(record.mark)}
      <div className={summary}>
        <div className={nameRow}>
          <div className={name}>
            {record.href === undefined ? (
              <AtomText
                text={record.name}
                font="label"
                element={level === 3 ? "h4" : "h3"}
              />
            ) : (
              <AtomLink label={record.name} href={record.href} />
            )}
          </div>
          {badge !== undefined && <AtomBadge label={badge} />}
        </div>
        {period !== "" && (
          <AtomText text={period} font="body-small" color="muted" />
        )}
      </div>
      {action !== undefined && (
        <AtomButton
          label={action.label}
          accessibleLabel={`${action.label}: ${record.name}`}
          appearance="quiet"
          onPress={action.onPress}
        />
      )}
    </div>
  );
}

function Steps(props: { steps: readonly HistoryStep[] }): ReactElement {
  return (
    <dl className={stepList}>
      {withKeys(props.steps).map(({ key, item }) => (
        <div key={key} className={step}>
          <dt>
            <AtomText text={item.date} font="body" color="muted" />
          </dt>
          <dd className={stepText}>
            <AtomText text={item.title} font="body" />
            {item.note !== undefined && (
              <AtomText text={item.note} font="body-small" color="muted" />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The steps with a key each. Steps may repeat a date and even a title, so
 * the key also counts how often the same step came before.
 */
function withKeys(
  steps: readonly HistoryStep[],
): readonly { readonly key: string; readonly item: HistoryStep }[] {
  const counts = new Map<string, number>();
  return steps.map((item) => {
    const text = `${item.date} ${item.title}`;
    const count = counts.get(text) ?? 0;
    counts.set(text, count + 1);
    return { key: `${text} ${count}`, item };
  });
}
