import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  detail,
  detailList,
  empty,
  entry,
  entryList,
  header,
  linkValue,
  section,
  term,
  value,
} from "./org-entry-section.css.ts";

/**
 * One labelled value of an entry. With href, the value is a link, such as
 * a phone number that starts a call.
 */
export type EntrySectionDetail = {
  readonly label: string;
  readonly value: string;
  readonly href?: string;
};

/**
 * One entry of an entry section: its title and its details.
 */
export type EntrySectionEntry = {
  readonly id: string;
  readonly title: string;
  readonly details: readonly EntrySectionDetail[];
};

/**
 * A titled card that lists entries read-only, such as people to call,
 * each with its title and labelled details below it. Without entries it
 * shows the empty text. With action, a quiet button at the end of the
 * title row starts editing, for example in a side panel.
 */
export function OrgEntrySection(props: {
  title: string;
  entries: readonly EntrySectionEntry[];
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
              <AtomText
                text={item.title}
                font="label"
                element={level === 3 ? "h4" : "h3"}
              />
              {item.details.length > 0 && (
                <dl className={detailList}>
                  {item.details.map((entryDetail) => (
                    <div key={entryDetail.label} className={detail}>
                      <dt className={term}>
                        <AtomText
                          text={entryDetail.label}
                          font="body"
                          color="muted"
                        />
                      </dt>
                      <dd
                        className={`${value} ${entryDetail.href === undefined ? "" : linkValue}`}
                      >
                        {entryDetail.href === undefined ? (
                          <AtomText text={entryDetail.value} font="body" />
                        ) : (
                          <AtomLink
                            label={entryDetail.value}
                            href={entryDetail.href}
                          />
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
