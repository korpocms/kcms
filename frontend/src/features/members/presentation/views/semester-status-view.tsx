import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import {
  OrgPersonGrid,
  type PersonGridGroup,
} from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { membersSemesterMessages } from "../messages/semester-messages";

/**
 * The status changes of a semester, one group per status in the
 * configured order, each member with the day, YYYY-MM-DD, they got it.
 */
export type SemesterStatusState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly groups: readonly {
        readonly statusName: string;
        readonly people: readonly {
          readonly memberId: string;
          readonly name: string;
          readonly since: string;
        }[];
      }[];
    };

type Messages = (typeof membersSemesterMessages)["de-DE"];

type Props = {
  state: SemesterStatusState;
  /** The address of a member's profile page, which app owns. */
  profileHref: (memberId: string) => string;
  /** The photo of a member as a URL, if one is known. */
  pictureOf: (memberId: string) => string | undefined;
};

/**
 * Who got which status in a semester, on the semester's page.
 */
export function SemesterStatusView(props: Props): ReactElement {
  const messages = useMessages(membersSemesterMessages);
  const format = useFormat();
  return (
    <TemplateEmbedded
      content={content(props, messages, format)}
      overlay={null}
      toast={null}
    />
  );
}

function content(props: Props, messages: Messages, format: Format): ReactNode {
  const state = props.state;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return (
        <OrgDataSection
          title={messages.title}
          rows={[]}
          content={
            <OrgPersonGrid
              label={messages.title}
              emptyText={messages.empty}
              layout="list"
              groups={groups(state, props, format)}
            />
          }
        />
      );
  }
}

type Loaded = Extract<SemesterStatusState, { kind: "loaded" }>;

function groups(
  state: Loaded,
  props: Props,
  format: Format,
): PersonGridGroup[] {
  return state.groups.map((group) => ({
    id: group.statusName,
    title: group.statusName,
    people: group.people.map((person) => ({
      id: `${person.memberId} ${person.since}`,
      name: person.name,
      href: props.profileHref(person.memberId),
      detail: format.date(new Date(`${person.since}T00:00`), "long"),
      pictureUrl: props.pictureOf(person.memberId),
    })),
  }));
}
